-- AlterTable: add rendimiento to Insumo (yield per batch, only meaningful for esRelleno=true)
ALTER TABLE "Insumo" ADD COLUMN "rendimiento" DOUBLE PRECISION NOT NULL DEFAULT 1;
