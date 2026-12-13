import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { CreateCompraDto, CreateInsumoDto, UpdateInsumoDto } from './insumos.dto';

@Injectable()
export class InsumosService {
  constructor(private readonly prisma: PrismaService) {}

  async list() {
    const rows = await this.prisma.insumo.findMany({ orderBy: { nombre: 'asc' } });
    return rows.map((r) => ({ ...r, stockBajo: r.stockActual < r.stockMinimo }));
  }

  create(dto: CreateInsumoDto) {
    return this.prisma.insumo.create({ data: { ...dto, esRelleno: dto.esRelleno ?? false } });
  }

  update(id: string, dto: UpdateInsumoDto) {
    return this.prisma.insumo.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    const recetas = await this.prisma.recetaLinea.count({ where: { insumoId: id } });
    if (recetas > 0) throw new BadRequestException('Insumo en uso en recetas');
    const usadoEnRelleno = await this.prisma.recetaRelleno.count({ where: { insumoId: id } });
    if (usadoEnRelleno > 0) throw new BadRequestException('Insumo en uso en recetas de rellenos');
    const compras = await this.prisma.compraInsumo.count({ where: { insumoId: id } });
    if (compras > 0) throw new BadRequestException('Insumo con historial de compras');
    await this.prisma.insumo.delete({ where: { id } });
  }

  registrarCompra(dto: CreateCompraDto) {
    return this.prisma.$transaction(async (tx) => {
      const compra = await tx.compraInsumo.create({
        data: {
          insumoId: dto.insumoId,
          cantidad: dto.cantidad,
          precioTotal: dto.precioTotal,
          proveedor: dto.proveedor ?? '',
          notas: dto.notas ?? '',
          ...(dto.fecha ? { fecha: new Date(dto.fecha) } : {}),
        },
      });
      const insumo = await tx.insumo.findUnique({ where: { id: dto.insumoId }, select: { stockActual: true, costoUnitario: true } });
      const totalStock = (insumo?.stockActual ?? 0) + dto.cantidad;
      const totalValor = (insumo?.stockActual ?? 0) * (insumo?.costoUnitario ?? 0) + dto.precioTotal;
      await tx.insumo.update({
        where: { id: dto.insumoId },
        data: {
          stockActual: { increment: dto.cantidad },
          costoUnitario: Math.round(totalValor / totalStock),
        },
      });
      return compra;
    });
  }

  listCompras() {
    return this.prisma.compraInsumo.findMany({
      orderBy: { fecha: 'desc' },
      include: { insumo: { select: { nombre: true, unidad: true } } },
    });
  }
}
