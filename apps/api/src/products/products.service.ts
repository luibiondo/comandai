import { HttpStatus, Injectable } from '@nestjs/common';
import { DomainError } from '../common/domain-error.js';
import { escapeLike } from '../common/like.js';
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
    return this.prisma.product.create({
      data: {
        restaurantId,
        name: input.name,
        description: input.description,
        priceCents: input.priceCents,
        categoryId: input.categoryId,
      },
      select: productSelect,
    });
  }

  async update(restaurantId: string, id: string, input: UpdateProductRequest) {
    const current = await this.prisma.product.findFirst({
      where: { id, restaurantId },
      select: { id: true },
    });
    if (!current) throw productNotFound();
    if (input.categoryId)
      await this.assertCategory(restaurantId, input.categoryId);
    return this.prisma.product.update({
      where: { id },
      data: {
        name: input.name,
        description: input.description,
        priceCents: input.priceCents,
        categoryId: input.categoryId,
        isActive: input.isActive,
      },
      select: productSelect,
    });
  }

  private async assertCategory(restaurantId: string, categoryId: string) {
    const category = await this.prisma.category.findFirst({
      where: { id: categoryId, restaurantId },
      select: { id: true },
    });
    if (!category) throw categoryNotFound();
  }
}
