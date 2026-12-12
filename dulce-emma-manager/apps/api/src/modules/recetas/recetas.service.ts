import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';

@Injectable()
export class RecetasService {
  constructor(private readonly prisma: PrismaService) {}

  getByProductoId(productoId: string) {
    return this.prisma.recetaLinea.findMany({
      where: { productoId },
      include: { insumo: { select: { nombre: true, unidad: true, costoUnitario: true } } },
    });
  }

  replace(productoId: string, lineas: { insumoId: string; cantidad: number }[]) {
    return this.prisma.$transaction([
      this.prisma.recetaLinea.deleteMany({ where: { productoId } }),
      this.prisma.recetaLinea.createMany({ data: lineas.map((l) => ({ ...l, productoId })) }),
    ]);
  }

  async getByRellenoId(rellenoId: string) {
    const [lineas, relleno] = await Promise.all([
      this.prisma.recetaRelleno.findMany({
        where: { rellenoId },
        include: { insumo: { select: { nombre: true, unidad: true, costoUnitario: true } } },
      }),
      this.prisma.insumo.findUnique({ where: { id: rellenoId }, select: { rendimiento: true } }),
    ]);
    return { lineas, rendimiento: relleno?.rendimiento ?? 1 };
  }

  replaceRelleno(rellenoId: string, lineas: { insumoId: string; cantidad: number }[], rendimiento?: number) {
    return this.prisma.$transaction([
      this.prisma.recetaRelleno.deleteMany({ where: { rellenoId } }),
      this.prisma.recetaRelleno.createMany({ data: lineas.map((l) => ({ ...l, rellenoId })) }),
      ...(rendimiento != null ? [this.prisma.insumo.update({ where: { id: rellenoId }, data: { rendimiento } })] : []),
    ]);
  }
}
