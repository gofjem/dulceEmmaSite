-- CreateEnum
CREATE TYPE "VentaTipo" AS ENUM ('FISICA', 'ONLINE');

-- CreateEnum
CREATE TYPE "VentaEstado" AS ENUM ('PENDIENTE', 'ENTREGADO', 'CANCELADO');

-- CreateTable
CREATE TABLE "Producto" (
    "id" TEXT NOT NULL,
    "supabaseId" INTEGER NOT NULL,
    "nombre" VARCHAR(200) NOT NULL,
    "categoria" VARCHAR(100) NOT NULL,
    "precioBase" INTEGER NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "syncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Producto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Insumo" (
    "id" TEXT NOT NULL,
    "nombre" VARCHAR(200) NOT NULL,
    "unidad" VARCHAR(20) NOT NULL,
    "stockActual" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "stockMinimo" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "costoUnitario" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Insumo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RecetaLinea" (
    "id" TEXT NOT NULL,
    "productoId" TEXT NOT NULL,
    "insumoId" TEXT NOT NULL,
    "cantidad" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "RecetaLinea_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Produccion" (
    "id" TEXT NOT NULL,
    "productoId" TEXT NOT NULL,
    "cantidad" INTEGER NOT NULL,
    "costoTotal" INTEGER NOT NULL,
    "costoUnitario" INTEGER NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notas" VARCHAR(500) NOT NULL DEFAULT '',

    CONSTRAINT "Produccion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompraInsumo" (
    "id" TEXT NOT NULL,
    "insumoId" TEXT NOT NULL,
    "cantidad" DOUBLE PRECISION NOT NULL,
    "precioTotal" INTEGER NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "proveedor" VARCHAR(200) NOT NULL DEFAULT '',
    "notas" VARCHAR(500) NOT NULL DEFAULT '',

    CONSTRAINT "CompraInsumo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Venta" (
    "id" TEXT NOT NULL,
    "tipo" "VentaTipo" NOT NULL,
    "supabasePedidoId" TEXT,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "estado" "VentaEstado" NOT NULL DEFAULT 'PENDIENTE',
    "total" INTEGER NOT NULL,
    "costoTotal" INTEGER NOT NULL DEFAULT 0,
    "notas" VARCHAR(500) NOT NULL DEFAULT '',

    CONSTRAINT "Venta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VentaLinea" (
    "id" TEXT NOT NULL,
    "ventaId" TEXT NOT NULL,
    "productoId" TEXT,
    "nombreProducto" VARCHAR(200) NOT NULL,
    "cantidad" INTEGER NOT NULL,
    "precioUnitario" INTEGER NOT NULL,
    "costoUnitario" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "VentaLinea_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Producto_supabaseId_key" ON "Producto"("supabaseId");

-- CreateIndex
CREATE UNIQUE INDEX "RecetaLinea_productoId_insumoId_key" ON "RecetaLinea"("productoId", "insumoId");

-- CreateIndex
CREATE INDEX "Produccion_productoId_fecha_idx" ON "Produccion"("productoId", "fecha");

-- CreateIndex
CREATE INDEX "CompraInsumo_insumoId_fecha_idx" ON "CompraInsumo"("insumoId", "fecha");

-- CreateIndex
CREATE UNIQUE INDEX "Venta_supabasePedidoId_key" ON "Venta"("supabasePedidoId");

-- CreateIndex
CREATE INDEX "Venta_fecha_tipo_idx" ON "Venta"("fecha", "tipo");

-- CreateIndex
CREATE INDEX "VentaLinea_ventaId_idx" ON "VentaLinea"("ventaId");

-- AddForeignKey
ALTER TABLE "RecetaLinea" ADD CONSTRAINT "RecetaLinea_productoId_fkey" FOREIGN KEY ("productoId") REFERENCES "Producto"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecetaLinea" ADD CONSTRAINT "RecetaLinea_insumoId_fkey" FOREIGN KEY ("insumoId") REFERENCES "Insumo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Produccion" ADD CONSTRAINT "Produccion_productoId_fkey" FOREIGN KEY ("productoId") REFERENCES "Producto"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompraInsumo" ADD CONSTRAINT "CompraInsumo_insumoId_fkey" FOREIGN KEY ("insumoId") REFERENCES "Insumo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VentaLinea" ADD CONSTRAINT "VentaLinea_ventaId_fkey" FOREIGN KEY ("ventaId") REFERENCES "Venta"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VentaLinea" ADD CONSTRAINT "VentaLinea_productoId_fkey" FOREIGN KEY ("productoId") REFERENCES "Producto"("id") ON DELETE SET NULL ON UPDATE CASCADE;
