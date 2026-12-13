import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { CreateProduccionDto, ProducirRellenoDto } from './produccion.dto';

@Injectable()
export class ProduccionService {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.produccion.findMany({
      orderBy: { fecha: 'desc' },
      include: { producto: { select: { nombre: true } } },
    });
  }

  listRellenos() {
    return this.prisma.produccionRelleno.findMany({
      orderBy: { fecha: 'desc' },
      include: { relleno: { select: { nombre: true, unidad: true } } },
    });
  }

  async create(dto: CreateProduccionDto) {
    const [lineas, producto] = await Promise.all([
      this.prisma.recetaLinea.findMany({
        where: { productoId: dto.productoId },
        include: { insumo: { select: { stockActual: true, costoUnitario: true } } },
      }),
      this.prisma.producto.findUnique({ where: { id: dto.productoId }, select: { rendimiento: true } }),
    ]);
    const rendimiento = producto?.rendimiento ?? 1;

    const overrideMap = new Map<string, number>(
      (dto.insumoOverrides ?? []).map((o) => [o.insumoId, o.cantidadUsada]),
    );

    // Scale recipe by cantidad/rendimiento; overrides bypass scaling
    const consumos = lineas.map((l) => ({
      insumoId: l.insumoId,
      consumo: overrideMap.has(l.insumoId) ? overrideMap.get(l.insumoId)! : l.cantidad * (dto.cantidad / rendimiento),
      costoUnitario: l.insumo.costoUnitario,
      stockActual: l.insumo.stockActual,
    }));

    for (const c of consumos) {
      if (c.stockActual < c.consumo) {
        throw new BadRequestException(`Stock insuficiente para insumo ${c.insumoId}`);
      }
    }

    const costoTotal = Math.round(consumos.reduce((s, c) => s + c.costoUnitario * c.consumo, 0));
    const costoUnitario = dto.cantidad > 0 ? Math.round(costoTotal / dto.cantidad) : 0;

    // ponytail: $transaction uses READ COMMITTED; two concurrent requests can both pass the stock check.
    // Acceptable for a single-operator bakery. Use SELECT FOR UPDATE if concurrency becomes a concern.
    return this.prisma.$transaction(async (tx) => {
      const produccion = await tx.produccion.create({
        data: {
          productoId: dto.productoId,
          cantidad: dto.cantidad,
          costoTotal,
          costoUnitario,
          notas: dto.notas ?? '',
        },
      });
      for (const c of consumos) {
        await tx.insumo.update({
          where: { id: c.insumoId },
          data: { stockActual: { decrement: c.consumo } },
        });
      }
      return produccion;
    });
  }

  async createRelleno(dto: ProducirRellenoDto) {
    const relleno = await this.prisma.insumo.findUnique({
      where: { id: dto.rellenoId },
      select: { rendimiento: true },
    });
    const rendimiento = relleno?.rendimiento ?? 1;

    const lineas = await this.prisma.recetaRelleno.findMany({
      where: { rellenoId: dto.rellenoId },
      include: { insumo: { select: { stockActual: true, costoUnitario: true } } },
    });

    const consumos = lineas.map((l) => ({
      insumoId: l.insumoId,
      consumo: l.cantidad * (dto.cantidad / rendimiento),
      costoUnitario: l.insumo.costoUnitario,
      stockActual: l.insumo.stockActual,
    }));

    for (const c of consumos) {
      if (c.stockActual < c.consumo) {
        throw new BadRequestException(`Stock insuficiente para insumo ${c.insumoId}`);
      }
    }

    const costoTotal = consumos.reduce((s, c) => s + c.costoUnitario * c.consumo, 0);
    const costoUnitario = dto.cantidad > 0 ? Math.round(costoTotal / dto.cantidad) : 0;

    return this.prisma.$transaction(async (tx) => {
      for (const c of consumos) {
        await tx.insumo.update({
          where: { id: c.insumoId },
          data: { stockActual: { decrement: c.consumo } },
        });
      }
      await tx.insumo.update({
        where: { id: dto.rellenoId },
        data: { stockActual: { increment: dto.cantidad }, costoUnitario },
      });
      return tx.produccionRelleno.create({
        data: { rellenoId: dto.rellenoId, cantidad: dto.cantidad, notas: dto.notas ?? '' },
      });
    });
  }
}
