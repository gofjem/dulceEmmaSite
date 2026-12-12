-- AlterTable: add esRelleno flag to Insumo
ALTER TABLE "Insumo" ADD COLUMN "esRelleno" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable RecetaRelleno
CREATE TABLE "RecetaRelleno" (
    "id" TEXT NOT NULL,
    "rellenoId" TEXT NOT NULL,
    "insumoId" TEXT NOT NULL,
    "cantidad" DOUBLE PRECISION NOT NULL,
    CONSTRAINT "RecetaRelleno_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "RecetaRelleno_rellenoId_insumoId_key" ON "RecetaRelleno"("rellenoId", "insumoId");

ALTER TABLE "RecetaRelleno" ADD CONSTRAINT "RecetaRelleno_rellenoId_fkey"
    FOREIGN KEY ("rellenoId") REFERENCES "Insumo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "RecetaRelleno" ADD CONSTRAINT "RecetaRelleno_insumoId_fkey"
    FOREIGN KEY ("insumoId") REFERENCES "Insumo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- CreateTable ProduccionRelleno
CREATE TABLE "ProduccionRelleno" (
    "id" TEXT NOT NULL,
    "rellenoId" TEXT NOT NULL,
    "cantidad" DOUBLE PRECISION NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notas" VARCHAR(500) NOT NULL DEFAULT '',
    CONSTRAINT "ProduccionRelleno_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ProduccionRelleno_rellenoId_fecha_idx" ON "ProduccionRelleno"("rellenoId", "fecha");

ALTER TABLE "ProduccionRelleno" ADD CONSTRAINT "ProduccionRelleno_rellenoId_fkey"
    FOREIGN KEY ("rellenoId") REFERENCES "Insumo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
