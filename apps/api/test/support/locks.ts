import type { Prisma } from '../../src/generated/prisma/client.js';
import { testPrisma } from './db.js';

/** pid da conexão do Postgres que roda a transação `tx`. */
export async function backendPid(
  tx: Prisma.TransactionClient,
): Promise<number> {
  const [{ pid }] = await tx.$queryRaw<
    { pid: number }[]
  >`SELECT pg_backend_pid() AS pid`;
  return pid;
}

/** Espera até alguma query ficar bloqueada por uma trava da conexão `pid`. */
export async function waitUntilBlockedBy(pid: number): Promise<void> {
  for (let i = 0; i < 100; i++) {
    const [{ blocked }] = await testPrisma.$queryRaw<{ blocked: number }[]>`
      SELECT count(*)::int AS blocked FROM pg_stat_activity
      WHERE ${pid}::int = ANY(pg_blocking_pids(pid))`;
    if (blocked > 0) return;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  throw new Error(`Nenhuma query ficou esperando a conexão ${pid}`);
}

/**
 * Roda `write` numa transação que fica aberta (sem commit) até `commit()`:
 * simula outra requisição gravando ao mesmo tempo que a da API.
 */
export async function holdTransaction(
  write: (tx: Prisma.TransactionClient) => Promise<unknown>,
) {
  let release = () => {};
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  let pid = 0;
  let markWritten = () => {};
  const written = new Promise<void>((resolve) => {
    markWritten = resolve;
  });
  const done = testPrisma.$transaction(async (tx) => {
    await write(tx);
    pid = await backendPid(tx);
    markWritten();
    await released;
  });
  await Promise.race([written, done]);
  return {
    /** Espera a API ficar bloqueada esperando esta transação. */
    waitUntilBlocking: () => waitUntilBlockedBy(pid),
    commit: async () => {
      release();
      await done;
    },
  };
}
