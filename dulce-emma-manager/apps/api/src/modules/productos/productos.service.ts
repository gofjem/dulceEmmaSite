import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma.service';

@Injectable()
export class ProductosService {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.producto.findMany({ orderBy: { nombre: 'asc' } });
  }

  patchStock(id: string, stock: number) {
    return this.prisma.producto.update({ where: { id }, data: { stockActual: stock } });
  }

  async sync() {
    const url = `${process.env.SUPABASE_URL}/rest/v1/productos?select=id,nombre,categoria,precio,variaciones,activo`;
    const headers = {
      apikey: process.env.SUPABASE_SERVICE_KEY!,
      Authorization: `Bearer ${process.env.SUPABASE_SERVICE_KEY!}`,
    };
    const res = await fetch(url, { headers });
    if (!res.ok) throw new Error(`Supabase error: ${res.status}`);
    const rows: any[] = await res.json();

    const results = await Promise.all(
      rows.map((row) => {
        const precioBase: number = row.precio ?? (Array.isArray(row.variaciones) && row.variaciones[0]?.precio) ?? 0;
        return this.prisma.producto.upsert({
          where: { supabaseId: row.id },
          update: { nombre: row.nombre, categoria: row.categoria, precioBase, activo: row.activo, syncedAt: new Date() },
          create: { supabaseId: row.id, nombre: row.nombre, categoria: row.categoria, precioBase, activo: row.activo },
        });
      }),
    );

    return { synced: results.length, total: results.length };
  }
}
