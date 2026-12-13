import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';
import { CreateVentaDto } from './ventas.dto';

@Injectable()
export class VentasService {
  constructor(private readonly prisma: PrismaService) {}

  list(desde: Date, hasta: Date) {
    return this.prisma.venta.findMany({
      where: { fecha: { gte: desde, lte: hasta } },
      orderBy: { fecha: 'desc' },
      include: { lineas: true },
    });
  }

  async create(dto: CreateVentaDto) {
    const lineasWithCosto = await Promise.all(
      dto.lineas.map(async (l) => {
        const costoUnitario = l.productoId
          ? ((await this.prisma.produccion.findFirst({
              where: { productoId: l.productoId },
              orderBy: { fecha: 'desc' },
              select: { costoUnitario: true },
            }))?.costoUnitario ?? 0)
          : 0;
        return { ...l, costoUnitario };
      }),
    );
    const total = lineasWithCosto.reduce((s, l) => s + l.precioUnitario * l.cantidad, 0);
    return this.prisma.venta.create({
      data: {
        tipo: 'FISICA',
        total,
        estado: 'PENDIENTE',
        notas: dto.notas ?? '',
        lineas: { createMany: { data: lineasWithCosto } },
      },
      include: { lineas: true },
    });
  }

  async sync() {
    const url = `${process.env.SUPABASE_URL}/rest/v1/pedidos?select=id,productos,total,estado,created_at&estado=neq.Cancelado&order=id.asc&limit=1000`;
    const headers = {
      apikey: process.env.SUPABASE_SERVICE_KEY!,
      Authorization: `Bearer ${process.env.SUPABASE_SERVICE_KEY!}`,
    };
    const res = await fetch(url, { headers });
    if (!res.ok) throw new Error(`Supabase error: ${res.status}`);
    const pedidos: any[] = await res.json();

    if (pedidos.length === 1000) {
      console.warn('VentasService.sync: recibidas 1000 filas (posible truncación). Implementar paginación si el negocio crece.');
    }

    const [existing, productos] = await Promise.all([
      this.prisma.venta.findMany({ where: { supabasePedidoId: { not: null } }, select: { supabasePedidoId: true } }),
      this.prisma.producto.findMany({ select: { id: true, nombre: true } }),
    ]);
    const existingIds = new Set(existing.map((v) => v.supabasePedidoId));
    const nombreToId = new Map(productos.map((p) => [p.nombre.toLowerCase(), p.id]));

    // Collect matched product IDs to fetch latest production costs in bulk
    const matchedIds = new Set<string>();
    for (const pedido of pedidos) {
      if (existingIds.has(String(pedido.id))) continue;
      for (const item of (pedido.productos ?? [])) {
        const pid = nombreToId.get(String(item.nombre ?? '').toLowerCase());
        if (pid) matchedIds.add(pid);
      }
    }
    const costoMap = new Map<string, number>();
    await Promise.all([...matchedIds].map(async (pid) => {
      const p = await this.prisma.produccion.findFirst({ where: { productoId: pid }, orderBy: { fecha: 'desc' }, select: { costoUnitario: true } });
      if (p) costoMap.set(pid, p.costoUnitario);
    }));

    let synced = 0;
    let skipped = 0;

    for (const pedido of pedidos) {
      if (existingIds.has(String(pedido.id))) { skipped++; continue; }

      const items: any[] = pedido.productos ?? [];
      const lineas = items.map((item: any) => {
        const productoId = nombreToId.get(String(item.nombre ?? '').toLowerCase()) ?? null;
        return {
          nombreProducto: String(item.nombre ?? ''),
          cantidad: Math.max(1, Number(item.cantidad) || 1),
          precioUnitario: Number(item.precioUnitario) || 0,
          costoUnitario: productoId ? (costoMap.get(productoId) ?? 0) : 0,
          productoId,
        };
      });

      await this.prisma.venta.create({
        data: {
          tipo: 'ONLINE',
          supabasePedidoId: String(pedido.id),
          fecha: pedido.created_at ? new Date(pedido.created_at) : new Date(),
          total: Number(pedido.total) || 0,
          estado: 'PENDIENTE',
          lineas: { createMany: { data: lineas } },
        },
      });
      synced++;
    }

    return { synced, skipped };
  }

  async resumen(desde: Date, hasta: Date) {
    const lineas = await this.prisma.ventaLinea.findMany({
      where: { venta: { fecha: { gte: desde, lte: hasta } } },
    });

    const map = new Map<string, { productoId: string | null; nombreProducto: string; totalUnidades: number; totalVenta: number; totalCosto: number }>();
    for (const l of lineas) {
      const key = l.productoId ?? l.nombreProducto;
      const existing = map.get(key) ?? { productoId: l.productoId, nombreProducto: l.nombreProducto, totalUnidades: 0, totalVenta: 0, totalCosto: 0 };
      existing.totalUnidades += l.cantidad;
      existing.totalVenta += l.precioUnitario * l.cantidad;
      existing.totalCosto += l.costoUnitario * l.cantidad;
      map.set(key, existing);
    }

    return Array.from(map.values())
      .map((r) => ({ ...r, ganancia: r.totalVenta - r.totalCosto }))
      .sort((a, b) => b.totalVenta - a.totalVenta);
  }
}
