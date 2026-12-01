import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import type { Env } from '../config/env.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { RolesGuard } from './guards/roles.guard.js';
import { normalizeEmail } from './password.js';

@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        secret: config.get('JWT_SECRET', { infer: true }),
        signOptions: {
          algorithm: 'HS256',
          expiresIn: config.get('ACCESS_TOKEN_EXPIRES_IN', { infer: true }),
        },
        verifyOptions: { algorithms: ['HS256'] },
      }),
    }),
    // Só a rota de login usa o ThrottlerGuard. O limite é por IP + e-mail: vários garçons
    // no mesmo Wi-Fi não se bloqueiam, mas cada conta aguenta só 5 tentativas por minuto.
    ThrottlerModule.forRoot({
      throttlers: [
        {
          name: 'login',
          ttl: 60_000,
          limit: 5,
          getTracker: (req) =>
            `${req.ip}:${normalizeEmail(typeof req.body?.email === 'string' ? req.body.email : '')}`,
        },
      ],
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    // A ordem importa: primeiro autentica (preenche request.user), depois checa o papel.
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AuthModule {}
