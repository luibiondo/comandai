import { z } from 'zod';
import { userRefSchema } from '../common/schemas.js';

/** Período máximo do relatório, em dias (inclusivo). */
export const MAX_REPORT_DAYS = 366;

// Sem `.meta({ id })`, para o OpenAPI expandir em parâmetros `in: query`.
// O schema só valida cada data; `to < from` e período longo dão 400 `INVALID_RANGE`
// no service, com `code` estável.
export const salesReportQuerySchema = z.object({
  from: z.iso.date().meta({
    description:
      'Primeiro dia operacional do período (`YYYY-MM-DD`, no fuso do restaurante).',
  }),
  to: z.iso.date().meta({
    description: `Último dia operacional do período, inclusivo (\`YYYY-MM-DD\`). Deve ser ≥ \`from\`, com até ${MAX_REPORT_DAYS} dias no total.`,
  }),
});

export type SalesReportQuery = z.infer<typeof salesReportQuerySchema>;

const cents = (description: string) => z.int().min(0).meta({ description });

export const salesReportTotalsSchema = z
  .object({
    tabCount: z.int().min(0).meta({ description: 'Comandas fechadas.' }),
    subtotalCents: cents('Soma dos subtotais congelados, em centavos.'),
    serviceFeeCents: cents('Soma das taxas de serviço, em centavos.'),
    totalCents: cents('Soma dos totais (subtotal + taxa), em centavos.'),
    averageTicketCents: cents(
      'Ticket médio: `totalCents / tabCount` arredondado; 0 sem comandas.',
    ),
  })
  .meta({ id: 'SalesReportTotals' });

export const salesReportDaySchema = z
  .object({
    date: z.iso.date().meta({ description: 'Dia operacional.' }),
    tabCount: z.int().min(0),
    subtotalCents: cents('Em centavos.'),
    serviceFeeCents: cents('Em centavos.'),
    totalCents: cents('Em centavos.'),
  })
  .meta({ id: 'SalesReportDay' });

export const salesReportProductSchema = z
  .object({
    productId: z.uuid(),
    productName: z.string().meta({ description: 'Nome atual do produto.' }),
    quantity: z.int().min(0).meta({ description: 'Unidades vendidas.' }),
    totalCents: cents(
      'Soma de quantidade × preço do momento do pedido, em centavos (sem taxa).',
    ),
  })
  .meta({ id: 'SalesReportProduct' });

export const salesReportEmployeeSchema = z
  .object({
    user: userRefSchema,
    itemQuantity: z.int().min(0).meta({
      description: 'Unidades lançadas por este usuário (itens ativos).',
    }),
    itemsTotalCents: cents(
      'Valor dos itens ativos lançados por este usuário, em centavos (sem taxa).',
    ),
    tabsClosed: z.int().min(0).meta({
      description:
        'Comandas do período fechadas por este usuário, todas elas, inclusive as com itens lançados por outros.',
    }),
  })
  .meta({ id: 'SalesReportEmployee' });

export const salesReportSchema = z
  .object({
    from: z.iso.date(),
    to: z.iso.date(),
    timezone: z.string().meta({
      description: 'Fuso IANA do restaurante usado no relatório.',
    }),
    dayCutoffHour: z.int().min(0).max(11).meta({
      description:
        'Hora de corte: comanda fechada antes dela (hora local) conta no dia anterior.',
    }),
    totals: salesReportTotalsSchema,
    byDay: z.array(salesReportDaySchema).meta({
      description:
        'Todos os dias do período, em ordem, inclusive os sem venda.',
    }),
    byProduct: z.array(salesReportProductSchema).meta({
      description:
        'Itens ativos das comandas fechadas, por produto, do maior `totalCents` para o menor.',
    }),
    byEmployee: z.array(salesReportEmployeeSchema).meta({
      description:
        'Por quem lançou os itens, mais as comandas que cada um fechou; do maior `itemsTotalCents` para o menor. A taxa de serviço fica só no total.',
    }),
  })
  .meta({ id: 'SalesReport' });

export type SalesReport = z.infer<typeof salesReportSchema>;
