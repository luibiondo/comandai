import type { INestApplication } from '@nestjs/common';
import { SchedulerRegistry } from '@nestjs/schedule';
import { createTestApp } from './support/app.js';
import {
  resetDb,
  seedFixture,
  testPrisma,
  type Fixture,
} from './support/db.js';
import { RefreshTokenCleanup } from '../src/maintenance/refresh-token-cleanup.js';

const DAY = 24 * 60 * 60 * 1000;

describe('Limpeza de refresh tokens (e2e)', () => {
  let app: INestApplication;
  let fx: Fixture;

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await resetDb();
    fx = await seedFixture();
  });

  afterAll(async () => {
    await app.close();
    await testPrisma.$disconnect();
  });

  it('apaga expirados e revogados há mais de 7 dias; mantém o resto', async () => {
    const now = new Date();
    const future = new Date(now.getTime() + 30 * DAY);
    const mk = (
      tokenHash: string,
      data: { expiresAt: Date; revokedAt?: Date },
    ) =>
      testPrisma.refreshToken.create({
        data: {
          userId: fx.a.admin.id,
          familyId: crypto.randomUUID(),
          tokenHash,
          ...data,
        },
      });

    await mk('expired', { expiresAt: new Date(now.getTime() - 1000) });
    await mk('revoked-old', {
      expiresAt: future,
      revokedAt: new Date(now.getTime() - 8 * DAY),
    });
    await mk('active', { expiresAt: future });
    await mk('revoked-recent', {
      expiresAt: future,
      revokedAt: new Date(now.getTime() - 2 * DAY),
    });

    const deleted = await app.get(RefreshTokenCleanup).run(now);

    expect(deleted).toBe(2);
    const left = await testPrisma.refreshToken.findMany({
      select: { tokenHash: true },
      orderBy: { tokenHash: 'asc' },
    });
    expect(left.map((t) => t.tokenHash)).toEqual(['active', 'revoked-recent']);
  });

  it('não agenda o cron no ambiente de teste', () => {
    expect(process.env.NODE_ENV).toBe('test');
    expect(() => app.get(SchedulerRegistry, { strict: false })).toThrow();
  });
});
