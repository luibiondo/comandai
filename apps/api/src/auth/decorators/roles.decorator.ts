import { Reflector } from '@nestjs/core';
import type { UserRole } from '../../generated/prisma/enums.js';

/** Restringe a rota (ou o controller) aos papéis informados. Ex.: `@Roles([UserRole.ADMIN])`. */
export const Roles = Reflector.createDecorator<UserRole[]>();
