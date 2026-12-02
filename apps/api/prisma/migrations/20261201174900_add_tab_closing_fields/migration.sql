-- AlterTable
ALTER TABLE "restaurants" ADD COLUMN     "service_fee_percent" INTEGER NOT NULL DEFAULT 10;

-- AlterTable
ALTER TABLE "tab_items" ADD COLUMN     "cancel_reason" TEXT;

-- AlterTable
ALTER TABLE "tabs" ADD COLUMN     "cancel_reason" TEXT,
ADD COLUMN     "service_fee_cents" INTEGER,
ADD COLUMN     "subtotal_cents" INTEGER,
ADD COLUMN     "total_cents" INTEGER;

-- Taxa de serviço entre 0% e 30% (o Prisma não modela CHECK).
ALTER TABLE "restaurants"
ADD CONSTRAINT "restaurants_service_fee_percent_check" CHECK ("service_fee_percent" BETWEEN 0 AND 30);
