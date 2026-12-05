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
}
