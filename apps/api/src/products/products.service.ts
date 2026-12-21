import { HttpStatus, Injectable } from '@nestjs/common';
import { DomainError } from '../common/domain-error.js';
import { escapeLike } from '../common/like.js';
import { foreignKeyViolationConstraint } from '../common/prisma-errors.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  CreateProductRequest,
  ListProductsQuery,
  UpdateProductRequest,
} from './products.schemas.js';

const productSelect = {
  id: true,
  categoryId: true,
  name: true,
  description: true,
  priceCents: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.ProductSelect;

const productNotFound = () =>
  new DomainError(
    HttpStatus.NOT_FOUND,
    'PRODUCT_NOT_FOUND',
    'Produto não encontrado',
  );

const categoryNotFound = () =>
  new DomainError(
    HttpStatus.NOT_FOUND,
    'CATEGORY_NOT_FOUND',
    'Categoria não encontrada',
  );

/**
 * A categoria pode ser apagada entre a checagem e a gravação: a FK falha (P2003)
 * e a resposta é a mesma da checagem, 404 `CATEGORY_NOT_FOUND`.
 */
function mapCategoryGone(error: unknown): never {
  if (foreignKeyViolationConstraint(error) === 'products_category_id_fkey') {
    throw categoryNotFound();
  }
  throw error;
}

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  list(restaurantId: string, query: ListProductsQuery) {
    return this.prisma.product.findMany({
      where: {
        restaurantId,
        ...(query.categoryId ? { categoryId: query.categoryId } : {}),
        ...(query.active !== undefined ? { isActive: query.active } : {}),
        ...(query.q
          ? {
              name: {
                contains: escapeLike(query.q),
                mode: 'insensitive' as const,
              },
            }
          : {}),
      },
      select: productSelect,
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
  }

  async create(restaurantId: string, input: CreateProductRequest) {
    if (input.categoryId)
      await this.assertCategory(restaurantId, input.categoryId);
    return this.prisma.product
      .create({
        data: {
          restaurantId,
          name: input.name,
          description: input.description,
          priceCents: input.priceCents,
          categoryId: input.categoryId,
        },
        select: productSelect,
      })
      .catch(mapCategoryGone);
  }

  async update(restaurantId: string, id: string, input: UpdateProductRequest) {
    const current = await this.prisma.product.findFirst({
      where: { id, restaurantId },
      select: { id: true },
    });
    if (!current) throw productNotFound();
    if (input.categoryId)
      await this.assertCategory(restaurantId, input.categoryId);
    return this.prisma.product
      .update({
        where: { id },
        data: {
          name: input.name,
          description: input.description,
          priceCents: input.priceCents,
          categoryId: input.categoryId,
          isActive: input.isActive,
        },
        select: productSelect,
      })
      .catch(mapCategoryGone);
  }

  private async assertCategory(restaurantId: string, categoryId: string) {
    const category = await this.prisma.category.findFirst({
      where: { id: categoryId, restaurantId },
      select: { id: true },
    });
    if (!category) throw categoryNotFound();
  }
}
