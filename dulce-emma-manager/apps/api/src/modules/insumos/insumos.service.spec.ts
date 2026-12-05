import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { InsumosService } from './insumos.service';

describe('InsumosService', () => {
  it('list() appends stockBajo flag when stockActual < stockMinimo', async () => {
    const rows = [
      { id: 'i1', stockActual: 1.0, stockMinimo: 2.0 },
      { id: 'i2', stockActual: 5.0, stockMinimo: 2.0 },
    ];
    const prisma = { insumo: { findMany: vi.fn().mockResolvedValue(rows) } } as any;
    const result = await new InsumosService(prisma).list();
    expect(result[0].stockBajo).toBe(true);
    expect(result[1].stockBajo).toBe(false);
  });

  it('remove() throws BadRequestException when recetaLineas exist (Review Focus #4)', async () => {
    const prisma = {
      recetaLinea: { count: vi.fn().mockResolvedValue(1) },
      compraInsumo: { count: vi.fn() },
      insumo: { delete: vi.fn() },
    } as any;
    await expect(new InsumosService(prisma).remove('i1')).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.insumo.delete).not.toHaveBeenCalled();
  });

  it('remove() throws BadRequestException when compras exist', async () => {
    const prisma = {
      recetaLinea: { count: vi.fn().mockResolvedValue(0) },
      compraInsumo: { count: vi.fn().mockResolvedValue(2) },
      insumo: { delete: vi.fn() },
    } as any;
    await expect(new InsumosService(prisma).remove('i1')).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.insumo.delete).not.toHaveBeenCalled();
  });

  it('registrarCompra() increments stock and replaces costoUnitario', async () => {
    const prisma = {
      $transaction: vi.fn().mockImplementation((fn: any) => fn(prisma)),
      compraInsumo: { create: vi.fn().mockResolvedValue({ id: 'c1' }) },
      insumo: { update: vi.fn().mockResolvedValue({}) },
    } as any;
    await new InsumosService(prisma).registrarCompra({ insumoId: 'i1', cantidad: 2.0, precioTotal: 1000 });
    expect(prisma.insumo.update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ stockActual: { increment: 2.0 }, costoUnitario: 500 }),
    }));
  });
});
