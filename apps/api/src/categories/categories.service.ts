import { HttpStatus, Injectable } from '@nestjs/common';
import { DomainError } from '../common/domain-error.js';
import { uniqueViolationConstraint } from '../common/prisma-errors.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  CreateCategoryRequest,
  UpdateCategoryRequest,
} from './categories.schemas.js';

const categorySelect = {
  id: true,
  name: true,
  sortOrder: true,
  _count: { select: { products: { where: { isActive: true } } } },
} satisfies Prisma.CategorySelect;

type CategoryRow = Prisma.CategoryGetPayload<{ select: typeof categorySelect }>;

function toCategory(row: CategoryRow) {
  const { _count, ...rest } = row;
  return { ...rest, productCount: _count.products };
}

const nameInUse = () =>
  new DomainError(
    HttpStatus.CONFLICT,
    'CATEGORY_NAME_IN_USE',
    'Já existe uma categoria com esse nome',
  );

const notFound = () =>
  new DomainError(
    HttpStatus.NOT_FOUND,
    'CATEGORY_NOT_FOUND',
    'Categoria não encontrada',
  );

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(restaurantId: string) {
    const rows = await this.prisma.category.findMany({
      where: { restaurantId },
      select: categorySelect,
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
    return rows.map(toCategory);
  }

  async create(restaurantId: string, input: CreateCategoryRequest) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        await this.assertNameFree(tx, restaurantId, input.name);
        let sortOrder = input.sortOrder;
        if (sortOrder === undefined) {
          const { _max } = await tx.category.aggregate({
            where: { restaurantId },
            _max: { sortOrder: true },
          });
          sortOrder = _max.sortOrder === null ? 0 : _max.sortOrder + 1;
        }
        const row = await tx.category.create({
          data: { restaurantId, name: input.name, sortOrder },
          select: categorySelect,
        });
        return toCategory(row);
      });
    } catch (error) {
      throw this.mapUnique(error);
    }
  }

  async update(restaurantId: string, id: string, input: UpdateCategoryRequest) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const current = await tx.category.findFirst({
          where: { id, restaurantId },
          select: { id: true },
        });
        if (!current) throw notFound();
        if (input.name !== undefined) {
          await this.assertNameFree(tx, restaurantId, input.name, id);
        }
        const row = await tx.category.update({
          where: { id },
          data: { name: input.name, sortOrder: input.sortOrder },
          select: categorySelect,
        });
        return toCategory(row);
      });
    } catch (error) {
      throw this.mapUnique(error);
    }
  }

  /** Os produtos da categoria ficam sem categoria (FK `onDelete: SetNull`). */
  async remove(restaurantId: string, id: string): Promise<void> {
    const { count } = await this.prisma.category.deleteMany({
      where: { id, restaurantId },
    });
    if (count === 0) throw notFound();
  }

  /**
   * Unicidade sem diferenciar caixa, dentro do restaurante. Compara com
   * `lower(name) = lower($1)` e não com o `mode: 'insensitive'` do Prisma, que
   * vira `ILIKE` sem escape e trataria `_`, `%` e `\` como curingas.
   */
  private async assertNameFree(
    tx: Prisma.TransactionClient,
    restaurantId: string,
    name: string,
    excludeId?: string,
  ) {
    const clash = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM categories
      WHERE restaurant_id = ${restaurantId}::uuid
        AND lower(name) = lower(${name})
        ${excludeId ? Prisma.sql`AND id <> ${excludeId}::uuid` : Prisma.empty}
      LIMIT 1`;
    if (clash.length > 0) throw nameInUse();
  }

  private mapUnique(error: unknown): unknown {
    return uniqueViolationConstraint(error) !== null ? nameInUse() : error;
  }
}
