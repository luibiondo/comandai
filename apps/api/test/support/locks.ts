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

/**
 * Espera até `count` queries ficarem bloqueadas por uma trava da conexão `pid`,
 * direta ou indiretamente: na fila de uma mesma linha, a segunda espera a
 * primeira, que espera `pid`.
 */
export async function waitUntilBlockedBy(
  pid: number,
  count = 1,
): Promise<void> {
  for (let i = 0; i < 100; i++) {
    const [{ blocked }] = await testPrisma.$queryRaw<{ blocked: number }[]>`
      WITH RECURSIVE waiting(pid) AS (
        SELECT pid FROM pg_stat_activity
        WHERE ${pid}::int = ANY(pg_blocking_pids(pid))
        UNION
        SELECT a.pid FROM pg_stat_activity a
        JOIN waiting w ON w.pid = ANY(pg_blocking_pids(a.pid))
      )
      SELECT count(*)::int AS blocked FROM waiting`;
    if (blocked >= count) return;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  throw new Error(
    `Menos de ${count} queries ficaram esperando a conexão ${pid}`,
  );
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
    /** Espera `count` requisições da API ficarem bloqueadas por esta transação. */
    waitUntilBlocking: (count = 1) => waitUntilBlockedBy(pid, count),
    commit: async () => {
      release();
      await done;
    },
  };
}
