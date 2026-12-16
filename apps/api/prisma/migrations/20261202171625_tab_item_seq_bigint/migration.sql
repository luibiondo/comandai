-- AlterTable
-- `seq` era SERIAL (int4, sequência global de todos os restaurantes). O Prisma gera
-- `SET DATA TYPE BIGSERIAL`, que o Postgres não aceita em ALTER: troca-se o tipo
-- da coluna e o da sequência à mão. Sem perda: int4 cabe em int8, e a sequência
-- continua do valor atual (o limite sobe para o máximo do bigint).
ALTER TABLE "tab_items" ALTER COLUMN "seq" SET DATA TYPE BIGINT;
ALTER SEQUENCE "tab_items_seq_seq" AS BIGINT;
