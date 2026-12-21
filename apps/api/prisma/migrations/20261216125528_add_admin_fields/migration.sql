-- AlterTable
ALTER TABLE "restaurants" ADD COLUMN     "day_cutoff_hour" INTEGER NOT NULL DEFAULT 5,
ADD COLUMN     "timezone" TEXT NOT NULL DEFAULT 'America/Sao_Paulo';

-- AlterTable
ALTER TABLE "tabs" ADD COLUMN     "reopen_reason" TEXT,
ADD COLUMN     "reopened_at" TIMESTAMP(3),
ADD COLUMN     "reopened_by_id" UUID;

-- CreateIndex
CREATE INDEX "tabs_restaurant_id_status_closed_at_idx" ON "tabs"("restaurant_id", "status", "closed_at");

-- AddForeignKey
ALTER TABLE "tabs" ADD CONSTRAINT "tabs_reopened_by_id_fkey" FOREIGN KEY ("reopened_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Hora de corte do dia no relatório: 0 a 11 (CHECK só aqui, o Prisma não modela).
ALTER TABLE "restaurants" ADD CONSTRAINT "restaurants_day_cutoff_hour_check" CHECK ("day_cutoff_hour" BETWEEN 0 AND 11);
