import { Injectable, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth-user.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { UpdateRestaurantRequest } from './restaurant.schemas.js';

const restaurantSelect = {
  id: true,
  name: true,
  serviceFeePercent: true,
  timezone: true,
  dayCutoffHour: true,
} as const;

@Injectable()
export class RestaurantService {
  constructor(private readonly prisma: PrismaService) {}

  async findOne(restaurantId: string) {
    const restaurant = await this.prisma.restaurant.findUnique({
      where: { id: restaurantId },
      select: restaurantSelect,
    });
    if (!restaurant) throw new NotFoundException('Restaurante não encontrado');
    return restaurant;
  }

  /** Comandas já fechadas não mudam: os totais são congelados no fechamento. */
  update(user: AuthUser, input: UpdateRestaurantRequest) {
    return this.prisma.restaurant.update({
      where: { id: user.restaurantId },
      data: {
        ...input,
        timezone:
          input.timezone === undefined
            ? undefined
            : canonicalTimezone(input.timezone),
      },
      select: restaurantSelect,
    });
  }
}

/**
 * Grafia canônica do fuso (o Intl aceita "america/sao_paulo" e devolve
 * "America/Sao_Paulo"): o relatório e os clients recebem sempre a mesma.
 */
function canonicalTimezone(timezone: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
  }).resolvedOptions().timeZone;
}
