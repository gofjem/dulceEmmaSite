import { describe, expect, it, vi } from 'vitest';
import { VentasService } from './ventas.service';

describe('VentasService', () => {
  it('sync() handles pedido with null productos without crashing (Review Focus #2)', async () => {
    const pedidos = [{ id: 'sup1', productos: null, total: 1000, estado: 'Pendiente', created_at: '2026-01-01' }];
    global.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => pedidos }) as any;
    const prisma = {
      venta: {
        findMany: vi.fn().mockResolvedValue([]),
        create: vi.fn().mockResolvedValue({ id: 'v1' }),
      },
    } as any;
    process.env.SUPABASE_URL = 'http://mock';
    process.env.SUPABASE_SERVICE_KEY = 'key';
    const result = await new VentasService(prisma).sync();
    expect(result.synced).toBe(1);
    expect(prisma.venta.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ tipo: 'ONLINE', total: 1000 }),
    }));
  });

  it('sync() warns when exactly 1000 rows returned (Review Focus #5)', async () => {
    const pedidos = Array.from({ length: 1000 }, (_, i) => ({
      id: `s${i}`, productos: [], total: 100, estado: 'Pendiente', created_at: '2026-01-01',
    }));
    global.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => pedidos }) as any;
    const prisma = {
      venta: { findMany: vi.fn().mockResolvedValue([]), create: vi.fn().mockResolvedValue({}) },
    } as any;
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    process.env.SUPABASE_URL = 'http://mock';
    process.env.SUPABASE_SERVICE_KEY = 'key';
    await new VentasService(prisma).sync();
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('1000'));
    warnSpy.mockRestore();
  });

  it('sync() maps created_at to fecha on imported ventas', async () => {
    const pedidos = [{ id: 'sup2', productos: [], total: 2000, estado: 'Pendiente', created_at: '2026-03-15T14:00:00Z' }];
    global.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => pedidos }) as any;
    const prisma = {
      venta: { findMany: vi.fn().mockResolvedValue([]), create: vi.fn().mockResolvedValue({ id: 'v2' }) },
    } as any;
    process.env.SUPABASE_URL = 'http://mock';
    process.env.SUPABASE_SERVICE_KEY = 'key';
    await new VentasService(prisma).sync();
    expect(prisma.venta.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ fecha: new Date('2026-03-15T14:00:00Z') }),
    }));
  });

  it('sync() skips pedidos already imported', async () => {
    const pedidos = [{ id: 'sup1', productos: [], total: 500, estado: 'Pendiente', created_at: '2026-01-01' }];
    global.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => pedidos }) as any;
    const prisma = {
      venta: {
        findMany: vi.fn().mockResolvedValue([{ supabasePedidoId: 'sup1' }]),
        create: vi.fn(),
      },
    } as any;
    process.env.SUPABASE_URL = 'http://mock';
    process.env.SUPABASE_SERVICE_KEY = 'key';
    const result = await new VentasService(prisma).sync();
    expect(result.synced).toBe(0);
    expect(result.skipped).toBe(1);
    expect(prisma.venta.create).not.toHaveBeenCalled();
  });
});
