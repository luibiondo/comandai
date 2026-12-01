import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Catalog } from './catalog.schemas.js';

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  async get(restaurantId: string): Promise<Catalog> {
    const [categories, products] = await Promise.all([
      this.prisma.category.findMany({
        where: { restaurantId },
        select: { id: true, name: true, sortOrder: true },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      }),
      this.prisma.product.findMany({
        where: { restaurantId, isActive: true },
        select: {
          id: true,
          categoryId: true,
          name: true,
          description: true,
          priceCents: true,
        },
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
      }),
    ]);
    return { categories, products };
  }
}
