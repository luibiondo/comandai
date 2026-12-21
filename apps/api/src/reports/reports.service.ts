import { HttpStatus, Injectable } from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user.js';
import { DomainError } from '../common/domain-error.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { addDays, businessDayRange, daysBetween } from './business-day.js';
import {
  MAX_REPORT_DAYS,
  type SalesReport,
  type SalesReportQuery,
} from './reports.schemas.js';

interface DayRow {
  bucket: number;
  tabCount: bigint;
  subtotalCents: bigint;
  serviceFeeCents: bigint;
  totalCents: bigint;
}

interface ProductRow {
  productId: string;
  productName: string;
  quantity: bigint;
  totalCents: bigint;
}

interface EmployeeRow {
  userId: string;
  userName: string;
  itemQuantity: bigint;
  itemsTotalCents: bigint;
  tabsClosed: bigint;
}

/** Somas chegam como `bigint` (SQL); a API devolve inteiros seguros do JS. */
function toInt(value: bigint): number {
  const n = Number(value);
  if (!Number.isSafeInteger(n)) {
    throw new Error(`Valor fora do intervalo seguro: ${value}`);
  }
  return n;
}

/**
 * Instante UTC como texto sem fuso ("2026-12-10 08:00:00.000"), para comparar com
 * `closed_at` (TIMESTAMP sem fuso, gravado em UTC) como `::timestamp`. Um
 * `timestamptz` faria o Postgres converter pelo `TimeZone` da sessão.
 */
function utcTimestamp(instant: Date): string {
  return instant.toISOString().slice(0, 23).replace('T', ' ');
}

const invalidRange = (message: string) =>
  new DomainError(HttpStatus.BAD_REQUEST, 'INVALID_RANGE', message);

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Agregação em SQL (`$queryRaw` tipado): o Prisma `groupBy` não soma expressões
   * (`quantity × unitPriceCents`) nem agrupa por faixa de datas. Os limites dos dias
   * vêm do `business-day.ts` (Intl), então o agrupamento por dia usa exatamente as
   * mesmas viradas que o filtro do período.
   */
  async sales(user: AuthUser, query: SalesReportQuery): Promise<SalesReport> {
    const span = daysBetween(query.from, query.to);
    if (span < 0)
      throw invalidRange('`to` deve ser igual ou posterior a `from`');
    if (span + 1 > MAX_REPORT_DAYS) {
      throw invalidRange(
        `O período pode ter no máximo ${MAX_REPORT_DAYS} dias`,
      );
    }

    // Não falha na prática: o JwtAuthGuard recarrega o usuário a cada requisição,
    // `users.restaurant_id` é FK e restaurante não é apagado. Se falhar, é 500.
    const restaurant = await this.prisma.restaurant.findUniqueOrThrow({
      where: { id: user.restaurantId },
      select: { timezone: true, dayCutoffHour: true },
    });
    const { timezone, dayCutoffHour } = restaurant;

    const dates = Array.from({ length: span + 1 }, (_, i) =>
      addDays(query.from, i),
    );
    // Início (UTC) de cada dia operacional; o fim do período é o início do dia seguinte.
    const dayStarts = dates.map(
      (date) => businessDayRange(date, date, timezone, dayCutoffHour).start,
    );
    const { start, end } = businessDayRange(
      query.from,
      query.to,
      timezone,
      dayCutoffHour,
    );

    const closedTabs = Prisma.sql`
      SELECT t.id, t.closed_by_id, t.closed_at,
             t.subtotal_cents, t.service_fee_cents, t.total_cents
      FROM tabs t
      WHERE t.restaurant_id = ${user.restaurantId}::uuid
        AND t.status = 'CLOSED'
        AND t.closed_at >= ${utcTimestamp(start)}::timestamp
        AND t.closed_at < ${utcTimestamp(end)}::timestamp`;
    // Limites do `width_bucket`: o início de cada dia e o fim do período. Dentro do
    // filtro acima, toda comanda cai num balde de 1 a `dates.length`.
    const thresholds = [...dayStarts, end].map(utcTimestamp);

    // REPEATABLE READ: as três consultas enxergam o mesmo retrato do banco, então
    // uma comanda fechada no meio do relatório não aparece só em parte dele.
    const [dayRows, productRows, employeeRows] = await this.prisma.$transaction(
      [
        this.prisma.$queryRaw<DayRow[]>`
          WITH closed AS (${closedTabs})
          SELECT width_bucket(c.closed_at, ${thresholds}::timestamp[]) AS bucket,
                 count(*)::bigint AS "tabCount",
                 coalesce(sum(c.subtotal_cents), 0)::bigint AS "subtotalCents",
                 coalesce(sum(c.service_fee_cents), 0)::bigint AS "serviceFeeCents",
                 coalesce(sum(c.total_cents), 0)::bigint AS "totalCents"
          FROM closed c
          GROUP BY bucket`,
        this.prisma.$queryRaw<ProductRow[]>`
          WITH closed AS (${closedTabs})
          SELECT ti.product_id AS "productId",
                 p.name AS "productName",
                 sum(ti.quantity)::bigint AS quantity,
                 sum(ti.quantity::bigint * ti.unit_price_cents)::bigint AS "totalCents"
          FROM tab_items ti
          JOIN closed c ON c.id = ti.tab_id
          JOIN products p ON p.id = ti.product_id
          WHERE ti.restaurant_id = ${user.restaurantId}::uuid
            AND ti.canceled_at IS NULL
          GROUP BY ti.product_id, p.name
          ORDER BY "totalCents" DESC, p.name ASC, ti.product_id ASC`,
        this.prisma.$queryRaw<EmployeeRow[]>`
          WITH closed AS (${closedTabs}),
          items AS (
            SELECT ti.created_by_id AS user_id,
                   sum(ti.quantity)::bigint AS quantity,
                   sum(ti.quantity::bigint * ti.unit_price_cents)::bigint AS total
            FROM tab_items ti
            JOIN closed c ON c.id = ti.tab_id
            WHERE ti.restaurant_id = ${user.restaurantId}::uuid
              AND ti.canceled_at IS NULL
            GROUP BY ti.created_by_id
          ),
          closers AS (
            SELECT c.closed_by_id AS user_id, count(*)::bigint AS tabs
            FROM closed c
            WHERE c.closed_by_id IS NOT NULL
            GROUP BY c.closed_by_id
          )
          SELECT u.id AS "userId",
                 u.name AS "userName",
                 coalesce(i.quantity, 0)::bigint AS "itemQuantity",
                 coalesce(i.total, 0)::bigint AS "itemsTotalCents",
                 coalesce(k.tabs, 0)::bigint AS "tabsClosed"
          FROM items i
          FULL JOIN closers k ON k.user_id = i.user_id
          JOIN users u ON u.id = coalesce(i.user_id, k.user_id)
          ORDER BY "itemsTotalCents" DESC, u.name ASC, u.id ASC`,
      ],
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );

    const byBucket = new Map<number, DayRow>();
    for (const row of dayRows) {
      const bucket = Number(row.bucket);
      // Balde fora dos dias seria comanda sumindo do relatório: melhor falhar (500).
      if (!Number.isInteger(bucket) || bucket < 1 || bucket > dates.length) {
        throw new Error(
          `Relatório de vendas: comanda fora dos dias do período (balde ${bucket})`,
        );
      }
      byBucket.set(bucket, row);
    }
    const byDay = dates.map((date, i) => {
      const row = byBucket.get(i + 1);
      return {
        date,
        tabCount: row ? toInt(row.tabCount) : 0,
        subtotalCents: row ? toInt(row.subtotalCents) : 0,
        serviceFeeCents: row ? toInt(row.serviceFeeCents) : 0,
        totalCents: row ? toInt(row.totalCents) : 0,
      };
    });

    // Os totais são a soma dos dias: por construção, batem com o `byDay`.
    const sum = (
      key: 'tabCount' | 'subtotalCents' | 'serviceFeeCents' | 'totalCents',
    ) => toInt(byDay.reduce((acc, day) => acc + BigInt(day[key]), 0n));
    const tabCount = sum('tabCount');
    const totalCents = sum('totalCents');

    return {
      from: query.from,
      to: query.to,
      timezone,
      dayCutoffHour,
      totals: {
        tabCount,
        subtotalCents: sum('subtotalCents'),
        serviceFeeCents: sum('serviceFeeCents'),
        totalCents,
        averageTicketCents:
          tabCount === 0 ? 0 : Math.round(totalCents / tabCount),
      },
      byDay,
      byProduct: productRows.map((row) => ({
        productId: row.productId,
        productName: row.productName,
        quantity: toInt(row.quantity),
        totalCents: toInt(row.totalCents),
      })),
      byEmployee: employeeRows.map((row) => ({
        user: { id: row.userId, name: row.userName },
        itemQuantity: toInt(row.itemQuantity),
        itemsTotalCents: toInt(row.itemsTotalCents),
        tabsClosed: toInt(row.tabsClosed),
      })),
    };
  }
}
