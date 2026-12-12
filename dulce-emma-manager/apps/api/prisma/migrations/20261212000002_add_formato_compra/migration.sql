-- AlterTable: add purchase format fields to Insumo
ALTER TABLE "Insumo" ADD COLUMN "unidadCompra" VARCHAR(50) NOT NULL DEFAULT '';
ALTER TABLE "Insumo" ADD COLUMN "cantPorUnidad" DOUBLE PRECISION NOT NULL DEFAULT 0;
