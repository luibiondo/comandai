import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service.js';
import { toAuthUser, type JwtPayload } from './auth-user.js';
import type { LoginResponse } from './auth.schemas.js';
import { getDummyHash, normalizeEmail, verifyPassword } from './password.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async login(email: string, password: string): Promise<LoginResponse> {
    const user = await this.prisma.user.findUnique({
      where: { email: normalizeEmail(email) },
    });

    // O scrypt roda mesmo quando o e-mail não existe, para o tempo de resposta não denunciar
    // quais e-mails estão cadastrados. Todas as falhas devolvem a mesma mensagem.
    const passwordMatches = await verifyPassword(
      password,
      user?.passwordHash ?? (await getDummyHash()),
    );
    if (!user || !passwordMatches || !user.isActive) {
      throw new UnauthorizedException('E-mail ou senha inválidos');
    }

    const payload: JwtPayload = { sub: user.id };
    return {
      accessToken: await this.jwt.signAsync(payload),
      tokenType: 'Bearer',
      user: toAuthUser(user),
    };
  }
}
