import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { ProduccionService } from './produccion.service';

describe('ProduccionService', () => {
  it('create() throws BadRequestException when stock is insufficient (Review Focus #1)', async () => {
    const lineas = [{ insumoId: 'i1', cantidad: 1.0, insumo: { stockActual: 0.5, costoUnitario: 1000 } }];
    const prisma = {
      recetaLinea: { findMany: vi.fn().mockResolvedValue(lineas) },
      $transaction: vi.fn(),
    } as any;
    await expect(
      new ProduccionService(prisma).create({ productoId: 'p1', cantidad: 1, notas: '' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('create() with no recipe succeeds with costoTotal = 0 (Review Focus #3)', async () => {
    const produccion = { id: 'prod1', costoTotal: 0, costoUnitario: 0 };
    const prisma = {
      recetaLinea: { findMany: vi.fn().mockResolvedValue([]) },
      $transaction: vi.fn().mockResolvedValue(produccion),
    } as any;
    const result = await new ProduccionService(prisma).create({ productoId: 'p1', cantidad: 2, notas: '' });
    expect(result.costoTotal).toBe(0);
    expect(prisma.$transaction).toHaveBeenCalled();
  });

  it('create() calculates costoTotal = costoUnitario × cantidad × receta.cantidad', async () => {
    const lineas = [{ insumoId: 'i1', cantidad: 0.5, insumo: { stockActual: 2.0, costoUnitario: 1000 } }];
    let capturedFn: any;
    const mockTx = { produccion: { create: vi.fn().mockResolvedValue({ costoTotal: 500 }) }, insumo: { update: vi.fn() } };
    const prisma = {
      recetaLinea: { findMany: vi.fn().mockResolvedValue(lineas) },
      $transaction: vi.fn().mockImplementation((fn: any) => { capturedFn = fn; return fn(mockTx); }),
    } as any;
    await new ProduccionService(prisma).create({ productoId: 'p1', cantidad: 1, notas: '' });
    // costoTotal = round(1000 * 0.5 * 1) = 500
    expect(mockTx.produccion.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ costoTotal: 500, costoUnitario: 500 }),
    }));
  });

  it('create() uses insumoOverrides quantities when provided', async () => {
    const lineas = [{ insumoId: 'i1', cantidad: 0.5, insumo: { stockActual: 2.0, costoUnitario: 1000 } }];
    const mockTx = { produccion: { create: vi.fn().mockResolvedValue({ costoTotal: 300 }) }, insumo: { update: vi.fn() } };
    const prisma = {
      recetaLinea: { findMany: vi.fn().mockResolvedValue(lineas) },
      $transaction: vi.fn().mockImplementation((fn: any) => fn(mockTx)),
    } as any;
    await new ProduccionService(prisma).create({
      productoId: 'p1',
      cantidad: 1,
      notas: '',
      insumoOverrides: [{ insumoId: 'i1', cantidadUsada: 0.3 }],
    });
    // With override 0.3 instead of recipe 0.5: costoTotal = round(1000 * 0.3) = 300
    expect(mockTx.produccion.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ costoTotal: 300 }),
    }));
    expect(mockTx.insumo.update).toHaveBeenCalledWith(expect.objectContaining({
      data: { stockActual: { decrement: 0.3 } },
    }));
  });

  it('create() throws BadRequestException when overridden quantity exceeds stock', async () => {
    const lineas = [{ insumoId: 'i1', cantidad: 0.5, insumo: { stockActual: 0.2, costoUnitario: 1000 } }];
    const prisma = {
      recetaLinea: { findMany: vi.fn().mockResolvedValue(lineas) },
      $transaction: vi.fn(),
    } as any;
    await expect(
      new ProduccionService(prisma).create({
        productoId: 'p1', cantidad: 1, notas: '',
        insumoOverrides: [{ insumoId: 'i1', cantidadUsada: 0.3 }],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
