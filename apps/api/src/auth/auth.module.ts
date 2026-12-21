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
    // Só login, signup e me/password usam o ApiThrottlerGuard (subclasse do ThrottlerGuard
    // com 429 no formato ErrorResponse). No login o limite é por IP + e-mail: vários garçons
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
        // Cadastro: 3 por hora por IP. Todo throttler nomeado vale para toda rota com
        // ThrottlerGuard, então login e me/password dão @SkipThrottle({ signup: true })
        // e o signup dá @SkipThrottle({ login: true }): um limite não afeta o outro.
        { name: 'signup', ttl: 3_600_000, limit: 3 },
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
