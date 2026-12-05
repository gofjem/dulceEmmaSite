import { describe, expect, it, vi } from 'vitest';
import { RecetasService } from './recetas.service';

describe('RecetasService', () => {
  it('getByProductoId() queries with insumo data included', async () => {
    const rows = [{ id: 'r1', productoId: 'p1', insumoId: 'i1', cantidad: 0.2, insumo: { nombre: 'Harina', unidad: 'kg', costoUnitario: 1200 } }];
    const prisma = { recetaLinea: { findMany: vi.fn().mockResolvedValue(rows) } } as any;
    await expect(new RecetasService(prisma).getByProductoId('p1')).resolves.toEqual(rows);
    expect(prisma.recetaLinea.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { productoId: 'p1' },
      include: { insumo: { select: { nombre: true, unidad: true, costoUnitario: true } } },
    }));
  });

  it('replace() uses $transaction with deleteMany then createMany', async () => {
    const deleteManyResult = { count: 1 };
    const createManyResult = { count: 1 };
    const prisma = {
      $transaction: vi.fn().mockResolvedValue([deleteManyResult, createManyResult]),
      recetaLinea: {
        deleteMany: vi.fn().mockReturnValue(deleteManyResult),
        createMany: vi.fn().mockReturnValue(createManyResult),
      },
    } as any;
    await new RecetasService(prisma).replace('p1', [{ insumoId: 'i1', cantidad: 0.5 }]);
    expect(prisma.$transaction).toHaveBeenCalledWith([deleteManyResult, createManyResult]);
    expect(prisma.recetaLinea.deleteMany).toHaveBeenCalledWith({ where: { productoId: 'p1' } });
    expect(prisma.recetaLinea.createMany).toHaveBeenCalledWith({ data: [{ insumoId: 'i1', cantidad: 0.5, productoId: 'p1' }] });
  });

  it('replace() with empty array deletes all lines', async () => {
    const prisma = {
      $transaction: vi.fn().mockResolvedValue([{ count: 2 }, { count: 0 }]),
      recetaLinea: { deleteMany: vi.fn(), createMany: vi.fn() },
    } as any;
    await new RecetasService(prisma).replace('p1', []);
    expect(prisma.$transaction).toHaveBeenCalled();
  });
});
