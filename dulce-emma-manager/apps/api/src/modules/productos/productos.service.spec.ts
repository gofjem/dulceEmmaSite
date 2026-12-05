import { describe, expect, it, vi } from 'vitest';
import { ProductosService } from './productos.service';

describe('ProductosService', () => {
  it('list() returns all from prisma ordered by nombre', async () => {
    const rows = [{ id: 'c1', nombre: 'Torta', supabaseId: 1, categoria: 'Torta', precioBase: 3500, activo: true, syncedAt: new Date() }];
    const prisma = { producto: { findMany: vi.fn().mockResolvedValue(rows) } } as any;
    await expect(new ProductosService(prisma).list()).resolves.toEqual(rows);
    expect(prisma.producto.findMany).toHaveBeenCalledWith({ orderBy: { nombre: 'asc' } });
  });

  it('sync() upserts rows from Supabase and returns counts', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [{ id: 1, nombre: 'Torta', categoria: 'Torta', precio: 3500, variaciones: null, activo: true }],
    }) as any;
    const prisma = { producto: { upsert: vi.fn().mockResolvedValue({}) } } as any;
    process.env.SUPABASE_URL = 'http://mock';
    process.env.SUPABASE_SERVICE_KEY = 'key';
    const result = await new ProductosService(prisma).sync();
    expect(result).toEqual({ synced: 1, total: 1 });
    expect(prisma.producto.upsert).toHaveBeenCalledWith(expect.objectContaining({ where: { supabaseId: 1 } }));
  });

  it('sync() uses variaciones[0].precio as fallback when precio is null', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [{ id: 2, nombre: 'Quesillo', categoria: 'Postres Artesanales', precio: null, variaciones: [{ precio: 12000 }], activo: true }],
    }) as any;
    const prisma = { producto: { upsert: vi.fn().mockResolvedValue({}) } } as any;
    process.env.SUPABASE_URL = 'http://mock';
    process.env.SUPABASE_SERVICE_KEY = 'key';
    await new ProductosService(prisma).sync();
    expect(prisma.producto.upsert).toHaveBeenCalledWith(expect.objectContaining({
      create: expect.objectContaining({ precioBase: 12000 }),
    }));
  });
});
