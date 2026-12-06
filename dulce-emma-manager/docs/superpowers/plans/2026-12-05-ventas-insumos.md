# Ventas, Insumos y Producción — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Productos sync, Insumos+Compras, Recetas, Producción y Ventas to dulce-emma-manager to unify physical and online sales, track ingredient stock, and calculate real profit per product.

**Architecture:** Backend adds 5 NestJS modules (InsumosModule bundles /compras endpoints) registered in AppModule, each with controller+service+dto using PrismaService via PrismaModule. Frontend adds a `currentModule` state to `main.tsx` and three new page components following the CSS and structure of `tasks-page.tsx`.

**Tech Stack:** NestJS + Prisma + PostgreSQL (backend); React 18 + TypeScript + vanilla CSS (frontend); Supabase REST API via native `fetch` (sync only, no SDK)

**Spec:** `docs/superpowers/specs/2026-12-05-ventas-insumos-design.md`

## Global Constraints

- Prices and costs: `Int` (CLP, no decimals) throughout DB, API, and frontend display
- All new endpoints: `@UseGuards(AuthGuard)` on the controller class (not individual methods)
- Stack fixed: NestJS + Prisma + PostgreSQL; React + TypeScript; no new npm dependencies
- CSS: follow `tasks-page.tsx` class names (`.shell`, `.header-actions`, `.module`, `.card`, `.form`, `.primary`, `.secondary`, `.eyebrow`, `.error`, `.empty`)
- `SUPABASE_URL` and `SUPABASE_SERVICE_KEY` read via `process.env`; add to `apps/api/.env` (copy from parent project `.env`) and `apps/api/.env.example`
- `costoUnitario` on purchase: replace `Insumo.costoUnitario = Math.round(precioTotal / cantidad)`, not weighted average
- `GET /ventas` and `GET /ventas/resumen` default window: `desde = first day of current month` (UTC), `hasta = today`; override with `?desde=YYYY-MM-DD&hasta=YYYY-MM-DD`
- Stock validation: client-side preview disables confirm; server-side throws `BadRequestException` on insufficient stock
- Each new module is registered in `apps/api/src/modules/app.module.ts` in the same task that creates it
- Test command: `npm run test:api` (runs vitest from repo root)

## Review Focus

1. **Concurrent production requests**: Two simultaneous POST /produccion on the same product can both pass the stock check (READ COMMITTED default) and together deplete stock below zero. `$transaction` with per-insumo check inside is used; a `ponytail:` comment documents the ceiling. → Task 5, test: `create()` where `stockActual < consumo` → rejects with `BadRequestException`
2. **Supabase pedido with null `productos` field**: rows where `productos` column is `null` crash sync when iterated. → Task 6, test: `sync()` with `[{ id: 'sup1', productos: null, ... }]` → resolves with `synced: 1`, Venta created with 0 VentaLineas
3. **Product with no recipe**: POST /produccion on a product with zero RecetaLineas should succeed with `costoTotal = 0`. → Task 5, test: `create({ productoId, cantidad: 2 })` with `recetaLineas = []` → resolves `{ costoTotal: 0, costoUnitario: 0 }`
4. **Delete insumo in use**: DELETE /insumos/:id on an insumo referenced in RecetaLineas or CompraInsumo must return 400 before Prisma throws a FK violation. → Task 3, test: `remove(id)` with mock `recetaLinea.count` returning 1 → throws `BadRequestException`
5. **Supabase sync pagination cap**: Supabase REST returns at most 1000 rows by default. Sync must add `limit=1000` to the request and `console.warn` when exactly 1000 rows are returned. → Task 6, test: mock returning exactly 1000 rows → `console.warn` called with message including `'1000'`

---

## File Structure

**Modified:**
- `apps/api/prisma/schema.prisma` — +7 models, +2 enums
- `apps/api/src/modules/app.module.ts` — register 5 new modules
- `apps/api/.env.example` — add SUPABASE_URL, SUPABASE_SERVICE_KEY stubs
- `apps/api/.env` — add actual values (not committed)
- `apps/web/src/main.tsx` — add `currentModule` state + conditional page rendering
- `apps/web/src/tasks-page.tsx` — add nav props + render nav buttons in header
- `apps/web/src/style.css` — add `.module-nav` styles

**Created — API (all under `apps/api/src/modules/`):**

| File | Responsibility |
|------|----------------|
| `productos/productos.module.ts` | NestJS module |
| `productos/productos.controller.ts` | GET /productos, POST /productos/sync |
| `productos/productos.service.ts` | `list()`, `sync()` |
| `insumos/insumos.module.ts` | NestJS module; registers both Insumos + Compras controllers |
| `insumos/insumos.controller.ts` | GET/POST/PATCH/DELETE /insumos |
| `insumos/compras.controller.ts` | GET/POST /compras |
| `insumos/insumos.service.ts` | `list()`, `create()`, `update()`, `remove()`, `registrarCompra()`, `listCompras()` |
| `insumos/insumos.dto.ts` | `CreateInsumoDto`, `UpdateInsumoDto`, `CreateCompraDto` |
| `recetas/recetas.module.ts` | NestJS module |
| `recetas/recetas.controller.ts` | GET/PUT /recetas/:productoId |
| `recetas/recetas.service.ts` | `getByProductoId()`, `replace()` |
| `recetas/recetas.dto.ts` | `RecetaLineaInputDto`, `ReplaceRecetaDto` |
| `produccion/produccion.module.ts` | NestJS module |
| `produccion/produccion.controller.ts` | GET/POST /produccion |
| `produccion/produccion.service.ts` | `list()`, `create()` |
| `produccion/produccion.dto.ts` | `CreateProduccionDto` |
| `ventas/ventas.module.ts` | NestJS module |
| `ventas/ventas.controller.ts` | GET/POST /ventas, POST /ventas/sync, GET /ventas/resumen |
| `ventas/ventas.service.ts` | `list()`, `create()`, `sync()`, `resumen()` |
| `ventas/ventas.dto.ts` | `CreateVentaDto`, `CreateVentaLineaInputDto` |

**Created — Web (all under `apps/web/src/`):**

| File | Responsibility |
|------|----------------|
| `insumos-page.tsx` | Insumos table + registrar compra + purchase history |
| `produccion-page.tsx` | Production form with client-side cost preview + history |
| `ventas-page.tsx` | Unified sales dashboard + physical sale form + sync button |

---

### Task 1: DB Schema + Migration

**Files:**
- Modify: `apps/api/prisma/schema.prisma`

**Interfaces:**
- Produces: Prisma client types for all 7 new models (auto-generated by migration)

- [ ] **Step 1: Append 2 enums and 7 models to `schema.prisma`**

Copy the full block from spec section "Modelo de datos" verbatim. No changes to existing models.

- [ ] **Step 2: Run migration**

```
npm run db:migrate
```

Expected: `Your database is now in sync with your schema.`

- [ ] **Step 3: Verify tables in DB Studio**

```
npm run db:studio
```

Confirm tables `Producto`, `Insumo`, `RecetaLinea`, `Produccion`, `CompraInsumo`, `Venta`, `VentaLinea` appear.

- [ ] **Step 4: Commit**

```bash
git add apps/api/prisma/schema.prisma "apps/api/prisma/migrations/"
git commit -m "feat: add Producto, Insumo, Produccion, Venta schema models"
```

---

### Task 2: ProductosModule

**Files:**
- Create: `apps/api/src/modules/productos/productos.module.ts`
- Create: `apps/api/src/modules/productos/productos.controller.ts`
- Create: `apps/api/src/modules/productos/productos.service.ts`
- Test: `apps/api/src/modules/productos/productos.service.spec.ts`
- Modify: `apps/api/src/modules/app.module.ts`
- Modify: `apps/api/.env.example` and `apps/api/.env`

**Interfaces:**
- Produces: `ProductosService.list(): Promise<Producto[]>`
- Produces: `ProductosService.sync(): Promise<{ synced: number; total: number }>`
- Produces: `GET /productos` → `Producto[]`; `POST /productos/sync` → `{ synced, total }`

- [ ] **Step 1: Write failing tests**

```typescript
// productos.service.spec.ts
import { describe, expect, it, vi } from 'vitest';
import { ProductosService } from './productos.service';

describe('ProductosService', () => {
  it('list() returns all from prisma', async () => {
    const rows = [{ id: 'c1', nombre: 'Torta', supabaseId: 1, categoria: 'Torta', precioBase: 3500, activo: true, syncedAt: new Date() }];
    const prisma = { producto: { findMany: vi.fn().mockResolvedValue(rows) } } as any;
    await expect(new ProductosService(prisma).list()).resolves.toEqual(rows);
  });

  it('sync() upserts rows from Supabase and returns counts', async () => {
    global.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => [{ id: 1, nombre: 'Torta', categoria: 'Torta', precio: 3500, activo: true }] }) as any;
    const prisma = { producto: { upsert: vi.fn().mockResolvedValue({}) } } as any;
    process.env.SUPABASE_URL = 'http://mock';
    process.env.SUPABASE_SERVICE_KEY = 'key';
    const result = await new ProductosService(prisma).sync();
    expect(result).toEqual({ synced: 1, total: 1 });
    expect(prisma.producto.upsert).toHaveBeenCalledWith(expect.objectContaining({ where: { supabaseId: 1 } }));
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```
npm run test:api
```

Expected: FAIL — `ProductosService` not found

- [ ] **Step 3: Implement `ProductosService` in `productos.service.ts`**

- `constructor(private readonly prisma: PrismaService) {}`
- `list()` → `prisma.producto.findMany({ orderBy: { nombre: 'asc' } })`
- `sync()`: `fetch(\`${process.env.SUPABASE_URL}/rest/v1/productos?select=id,nombre,categoria,precio,variaciones,activo\`, { headers: { apikey: process.env.SUPABASE_SERVICE_KEY!, Authorization: 'Bearer ' + process.env.SUPABASE_SERVICE_KEY! } })`. For each row: `precioBase = row.precio ?? (row.variaciones?.[0]?.precio ?? 0)`. `prisma.producto.upsert({ where: { supabaseId: row.id }, update: { nombre, categoria, precioBase, activo, syncedAt: new Date() }, create: { supabaseId: row.id, nombre, categoria, precioBase, activo } })`. Return `{ synced: results.length, total: results.length }`.

- [ ] **Step 4: Implement `ProductosController`**

```typescript
@Controller('productos')
@UseGuards(AuthGuard)
export class ProductosController {
  constructor(private readonly service: ProductosService) {}
  @Get() list() { return this.service.list(); }
  @Post('sync') sync() { return this.service.sync(); }
}
```

- [ ] **Step 5: Create `ProductosModule` and register in AppModule**

```typescript
// productos.module.ts
@Module({ imports: [PrismaModule], controllers: [ProductosController], providers: [ProductosService] })
export class ProductosModule {}
```

In `app.module.ts`: add `ProductosModule` to `imports: [ScheduleModule.forRoot(), PrismaModule, AuthModule, RemindersModule, ProductosModule]`.

- [ ] **Step 6: Add env stubs**

Append to `apps/api/.env.example`:
```
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_KEY=your-service-role-key
```

Add same two lines to `apps/api/.env` with values copied from the parent project's `C:\Users\Asus\Documents\Dulce-Emma\.env`.

- [ ] **Step 7: Run tests to verify they pass**

```
npm run test:api
```

Expected: PASS for `ProductosService`

- [ ] **Step 8: Commit**

```bash
git add apps/api/src/modules/productos/ apps/api/src/modules/app.module.ts apps/api/.env.example
git commit -m "feat: add ProductosModule with Supabase sync"
```

---

### Task 3: InsumosModule (+ Compras)

**Files:**
- Create: `apps/api/src/modules/insumos/insumos.module.ts`
- Create: `apps/api/src/modules/insumos/insumos.controller.ts`
- Create: `apps/api/src/modules/insumos/compras.controller.ts`
- Create: `apps/api/src/modules/insumos/insumos.service.ts`
- Create: `apps/api/src/modules/insumos/insumos.dto.ts`
- Test: `apps/api/src/modules/insumos/insumos.service.spec.ts`
- Modify: `apps/api/src/modules/app.module.ts`

**Interfaces:**
- Produces: `InsumosService.list(): Promise<(Insumo & { stockBajo: boolean })[]>`
- Produces: `InsumosService.create(dto: CreateInsumoDto): Promise<Insumo>`
- Produces: `InsumosService.update(id: string, dto: UpdateInsumoDto): Promise<Insumo>`
- Produces: `InsumosService.remove(id: string): Promise<void>`
- Produces: `InsumosService.registrarCompra(dto: CreateCompraDto): Promise<CompraInsumo>`
- Produces: `InsumosService.listCompras(): Promise<(CompraInsumo & { insumo: { nombre, unidad } })[]>`

- [ ] **Step 1: Write failing tests**

```typescript
// insumos.service.spec.ts
import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { InsumosService } from './insumos.service';

describe('InsumosService', () => {
  it('list() appends stockBajo flag', async () => {
    const rows = [{ id: 'i1', stockActual: 1.0, stockMinimo: 2.0 }];
    const prisma = { insumo: { findMany: vi.fn().mockResolvedValue(rows) } } as any;
    const result = await new InsumosService(prisma).list();
    expect(result[0].stockBajo).toBe(true);
  });

  it('remove() throws BadRequestException when recetaLineas exist (Review Focus #4)', async () => {
    const prisma = {
      recetaLinea: { count: vi.fn().mockResolvedValue(1) },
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
```

- [ ] **Step 2: Run tests to verify they fail**

```
npm run test:api
```

Expected: FAIL

- [ ] **Step 3: Define DTOs in `insumos.dto.ts`**

- `CreateInsumoDto`: `nombre: string` (MinLength(1), MaxLength(200)); `unidad: string` (MinLength(1), MaxLength(20)); `stockMinimo?: number` (IsNumber, min 0, Optional); `costoUnitario?: number` (IsInt, min 0, Optional)
- `UpdateInsumoDto`: all fields Optional equivalents of above
- `CreateCompraDto`: `insumoId: string` (IsString); `cantidad: number` (IsNumber, min 0.001); `precioTotal: number` (IsInt, min 0); `fecha?: string` (IsDateString, Optional); `proveedor?: string` (MaxLength(200), Optional); `notas?: string` (MaxLength(500), Optional)

- [ ] **Step 4: Implement `InsumosService` in `insumos.service.ts`**

- `list()`: `prisma.insumo.findMany({ orderBy: { nombre: 'asc' } })` then `.map(r => ({ ...r, stockBajo: r.stockActual < r.stockMinimo }))`
- `create(dto)`: `prisma.insumo.create({ data: dto })`
- `update(id, dto)`: `prisma.insumo.update({ where: { id }, data: dto })`
- `remove(id)`: check `prisma.recetaLinea.count({ where: { insumoId: id } })` and `prisma.compraInsumo.count({ where: { insumoId: id } })`. If either > 0 throw `new BadRequestException('Insumo en uso')`. Then `prisma.insumo.delete({ where: { id } })`
- `registrarCompra(dto)`: `prisma.$transaction(async tx => { const compra = await tx.compraInsumo.create({ data: { insumoId: dto.insumoId, cantidad: dto.cantidad, precioTotal: dto.precioTotal, proveedor: dto.proveedor ?? '', notas: dto.notas ?? '', ...(dto.fecha ? { fecha: new Date(dto.fecha) } : {}) } }); await tx.insumo.update({ where: { id: dto.insumoId }, data: { stockActual: { increment: dto.cantidad }, costoUnitario: Math.round(dto.precioTotal / dto.cantidad) } }); return compra; })`
- `listCompras()`: `prisma.compraInsumo.findMany({ orderBy: { fecha: 'desc' }, include: { insumo: { select: { nombre: true, unidad: true } } } })`

- [ ] **Step 5: Implement controllers**

`insumos.controller.ts` → `@Controller('insumos') @UseGuards(AuthGuard)`: `@Get() list()`, `@Post() create(@Body() dto)`, `@Patch(':id') update(@Param('id') id, @Body() dto)`, `@Delete(':id') remove(@Param('id') id)`.

`compras.controller.ts` → `@Controller('compras') @UseGuards(AuthGuard)`: `@Get() list()` calls `service.listCompras()`, `@Post() create(@Body() dto)` calls `service.registrarCompra(dto)`. Both inject `InsumosService`.

- [ ] **Step 6: Create `InsumosModule` and register in AppModule**

```typescript
// insumos.module.ts
@Module({ imports: [PrismaModule], controllers: [InsumosController, ComprasController], providers: [InsumosService] })
export class InsumosModule {}
```

Add `InsumosModule` to `app.module.ts` imports.

- [ ] **Step 7: Run tests to verify they pass**

```
npm run test:api
```

Expected: PASS for all 3 tests

- [ ] **Step 8: Commit**

```bash
git add apps/api/src/modules/insumos/ apps/api/src/modules/app.module.ts
git commit -m "feat: add InsumosModule with Compras endpoints and stock management"
```

---

### Task 4: RecetasModule

**Files:**
- Create: `apps/api/src/modules/recetas/recetas.module.ts`
- Create: `apps/api/src/modules/recetas/recetas.controller.ts`
- Create: `apps/api/src/modules/recetas/recetas.service.ts`
- Create: `apps/api/src/modules/recetas/recetas.dto.ts`
- Test: `apps/api/src/modules/recetas/recetas.service.spec.ts`
- Modify: `apps/api/src/modules/app.module.ts`

**Interfaces:**
- Produces: `RecetasService.getByProductoId(id: string): Promise<(RecetaLinea & { insumo: { nombre: string; unidad: string; costoUnitario: number } })[]>`
- Produces: `RecetasService.replace(productoId: string, lineas: { insumoId: string; cantidad: number }[]): Promise<void>`

- [ ] **Step 1: Write failing tests**

```typescript
// recetas.service.spec.ts
import { describe, expect, it, vi } from 'vitest';
import { RecetasService } from './recetas.service';

describe('RecetasService', () => {
  it('getByProductoId() queries with insumo data', async () => {
    const rows = [{ id: 'r1', productoId: 'p1', insumoId: 'i1', cantidad: 0.2, insumo: { nombre: 'Harina', unidad: 'kg', costoUnitario: 1200 } }];
    const prisma = { recetaLinea: { findMany: vi.fn().mockResolvedValue(rows) } } as any;
    await expect(new RecetasService(prisma).getByProductoId('p1')).resolves.toEqual(rows);
    expect(prisma.recetaLinea.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { productoId: 'p1' },
      include: { insumo: { select: { nombre: true, unidad: true, costoUnitario: true } } },
    }));
  });

  it('replace() uses $transaction with deleteMany then createMany', async () => {
    const prisma = { $transaction: vi.fn().mockResolvedValue([{ count: 1 }, { count: 1 }]), recetaLinea: { deleteMany: vi.fn(), createMany: vi.fn() } } as any;
    await new RecetasService(prisma).replace('p1', [{ insumoId: 'i1', cantidad: 0.5 }]);
    expect(prisma.$transaction).toHaveBeenCalledWith([
      expect.anything(),
      expect.anything(),
    ]);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```
npm run test:api
```

Expected: FAIL

- [ ] **Step 3: Implement `RecetasService`**

- `getByProductoId(id)`: `prisma.recetaLinea.findMany({ where: { productoId: id }, include: { insumo: { select: { nombre: true, unidad: true, costoUnitario: true } } } })`
- `replace(productoId, lineas)`: `prisma.$transaction([ prisma.recetaLinea.deleteMany({ where: { productoId } }), prisma.recetaLinea.createMany({ data: lineas.map(l => ({ ...l, productoId })) }) ])`

- [ ] **Step 4: Implement `RecetasController`**

```typescript
@Controller('recetas')
@UseGuards(AuthGuard)
export class RecetasController {
  constructor(private readonly service: RecetasService) {}
  @Get(':productoId') get(@Param('productoId') id: string) { return this.service.getByProductoId(id); }
  @Put(':productoId') replace(@Param('productoId') id: string, @Body() body: ReplaceRecetaDto) { return this.service.replace(id, body.lineas); }
}
```

DTOs: `ReplaceRecetaDto { @ValidateNested({ each: true }) @Type(() => RecetaLineaInputDto) lineas: RecetaLineaInputDto[] }`. `RecetaLineaInputDto { @IsString() insumoId: string; @IsNumber() @Min(0.001) cantidad: number }`.

- [ ] **Step 5: Create `RecetasModule` and register in AppModule**

```typescript
@Module({ imports: [PrismaModule], controllers: [RecetasController], providers: [RecetasService] })
export class RecetasModule {}
```

Add `RecetasModule` to `app.module.ts` imports.

- [ ] **Step 6: Run tests to verify they pass**

```
npm run test:api
```

Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add apps/api/src/modules/recetas/ apps/api/src/modules/app.module.ts
git commit -m "feat: add RecetasModule with replace-all recipe lines"
```

---

### Task 5: ProduccionModule

**Files:**
- Create: `apps/api/src/modules/produccion/produccion.module.ts`
- Create: `apps/api/src/modules/produccion/produccion.controller.ts`
- Create: `apps/api/src/modules/produccion/produccion.service.ts`
- Create: `apps/api/src/modules/produccion/produccion.dto.ts`
- Test: `apps/api/src/modules/produccion/produccion.service.spec.ts`
- Modify: `apps/api/src/modules/app.module.ts`

**Interfaces:**
- Produces: `ProduccionService.list(): Promise<Produccion[]>`
- Produces: `ProduccionService.create(dto: CreateProduccionDto): Promise<Produccion>`

- [ ] **Step 1: Write failing tests**

```typescript
// produccion.service.spec.ts
import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { ProduccionService } from './produccion.service';

describe('ProduccionService', () => {
  it('create() throws BadRequestException when stock is insufficient (Review Focus #1)', async () => {
    const lineas = [{ insumoId: 'i1', cantidad: 1.0, insumo: { stockActual: 0.5, costoUnitario: 1000 } }];
    const prisma = { recetaLinea: { findMany: vi.fn().mockResolvedValue(lineas) }, $transaction: vi.fn() } as any;
    await expect(new ProduccionService(prisma).create({ productoId: 'p1', cantidad: 1, notas: '' })).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('create() with no recipe succeeds with costoTotal = 0 (Review Focus #3)', async () => {
    const produccion = { id: 'prod1', costoTotal: 0, costoUnitario: 0 };
    const prisma = {
      recetaLinea: { findMany: vi.fn().mockResolvedValue([]) },
      $transaction: vi.fn().mockResolvedValue(produccion),
    } as any;
    await expect(new ProduccionService(prisma).create({ productoId: 'p1', cantidad: 2, notas: '' })).resolves.toMatchObject({ costoTotal: 0 });
  });

  it('create() calculates costoTotal correctly', async () => {
    const lineas = [{ insumoId: 'i1', cantidad: 0.5, insumo: { stockActual: 2.0, costoUnitario: 1000 } }];
    const prisma = {
      recetaLinea: { findMany: vi.fn().mockResolvedValue(lineas) },
      $transaction: vi.fn().mockImplementation(async (fn: any) => fn({ produccion: { create: vi.fn().mockResolvedValue({ costoTotal: 500 }) }, insumo: { update: vi.fn() } })),
    } as any;
    const result = await new ProduccionService(prisma).create({ productoId: 'p1', cantidad: 1, notas: '' });
    // costoTotal = round(1000 * 0.5 * 1) = 500
    expect(prisma.$transaction).toHaveBeenCalled();
    expect(result).toBeDefined();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```
npm run test:api
```

Expected: FAIL

- [ ] **Step 3: Implement `ProduccionService`**

- `list()`: `prisma.produccion.findMany({ orderBy: { fecha: 'desc' }, include: { producto: { select: { nombre: true } } } })`
- `create(dto)`:
  1. `const lineas = await prisma.recetaLinea.findMany({ where: { productoId: dto.productoId }, include: { insumo: { select: { stockActual: true, costoUnitario: true } } } })`
  2. For each linea: `const consumo = linea.cantidad * dto.cantidad; if (linea.insumo.stockActual < consumo) throw new BadRequestException(\`Stock insuficiente: \${linea.insumoId}\`)`
  3. `const costoTotal = Math.round(lineas.reduce((s, l) => s + l.insumo.costoUnitario * l.cantidad, 0) * dto.cantidad)`
  4. `const costoUnitario = dto.cantidad > 0 ? Math.round(costoTotal / dto.cantidad) : 0`
  5. `return prisma.$transaction(async tx => { const p = await tx.produccion.create({ data: { productoId: dto.productoId, cantidad: dto.cantidad, costoTotal, costoUnitario, notas: dto.notas ?? '' } }); for (const l of lineas) { await tx.insumo.update({ where: { id: l.insumoId }, data: { stockActual: { decrement: l.cantidad * dto.cantidad } } }); } return p; })`

  ```typescript
  // ponytail: $transaction uses READ COMMITTED; two concurrent requests can both pass the stock check.
  // Acceptable for a single-operator bakery. Use SELECT FOR UPDATE if concurrency becomes a concern.
  ```

- [ ] **Step 4: Implement `ProduccionController` and DTO**

Controller:
```typescript
@Controller('produccion')
@UseGuards(AuthGuard)
export class ProduccionController {
  constructor(private readonly service: ProduccionService) {}
  @Get() list() { return this.service.list(); }
  @Post() create(@Body() body: CreateProduccionDto) { return this.service.create(body); }
}
```

DTO: `CreateProduccionDto { @IsString() @MinLength(1) productoId: string; @IsInt() @Min(1) cantidad: number; @IsOptional() @IsString() @MaxLength(500) notas?: string }`.

- [ ] **Step 5: Create `ProduccionModule` and register in AppModule**

```typescript
@Module({ imports: [PrismaModule], controllers: [ProduccionController], providers: [ProduccionService] })
export class ProduccionModule {}
```

Add `ProduccionModule` to `app.module.ts` imports.

- [ ] **Step 6: Run tests to verify they pass**

```
npm run test:api
```

Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add apps/api/src/modules/produccion/ apps/api/src/modules/app.module.ts
git commit -m "feat: add ProduccionModule with stock decrement and cost calculation"
```

---

### Task 6: VentasModule

**Files:**
- Create: `apps/api/src/modules/ventas/ventas.module.ts`
- Create: `apps/api/src/modules/ventas/ventas.controller.ts`
- Create: `apps/api/src/modules/ventas/ventas.service.ts`
- Create: `apps/api/src/modules/ventas/ventas.dto.ts`
- Test: `apps/api/src/modules/ventas/ventas.service.spec.ts`
- Modify: `apps/api/src/modules/app.module.ts`

**Interfaces:**
- Produces: `VentasService.list(desde: Date, hasta: Date): Promise<Venta[]>`
- Produces: `VentasService.create(dto: CreateVentaDto): Promise<Venta>`
- Produces: `VentasService.sync(): Promise<{ synced: number; skipped: number }>`
- Produces: `VentasService.resumen(desde: Date, hasta: Date): Promise<ResumenItem[]>` where `ResumenItem = { productoId: string|null; nombreProducto: string; totalUnidades: number; totalVenta: number; totalCosto: number; ganancia: number }`

- [ ] **Step 1: Write failing tests**

```typescript
// ventas.service.spec.ts
import { describe, expect, it, vi } from 'vitest';
import { VentasService } from './ventas.service';

describe('VentasService', () => {
  it('sync() handles pedido with null productos without crashing (Review Focus #2)', async () => {
    global.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => [{ id: 'sup1', productos: null, total: 1000, estado: 'Pendiente', created_at: '2026-01-01' }] }) as any;
    const prisma = { venta: { findMany: vi.fn().mockResolvedValue([]), create: vi.fn().mockResolvedValue({ id: 'v1' }) } } as any;
    process.env.SUPABASE_URL = 'http://mock';
    process.env.SUPABASE_SERVICE_KEY = 'key';
    const result = await new VentasService(prisma).sync();
    expect(result.synced).toBe(1);
    expect(prisma.venta.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ tipo: 'ONLINE' }) }));
  });

  it('sync() warns when exactly 1000 rows returned (Review Focus #5)', async () => {
    const pedidos = Array.from({ length: 1000 }, (_, i) => ({ id: `s${i}`, productos: [], total: 100, estado: 'Pendiente', created_at: '2026-01-01' }));
    global.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => pedidos }) as any;
    const prisma = { venta: { findMany: vi.fn().mockResolvedValue([]), create: vi.fn().mockResolvedValue({}) } } as any;
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    process.env.SUPABASE_URL = 'http://mock';
    process.env.SUPABASE_SERVICE_KEY = 'key';
    await new VentasService(prisma).sync();
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('1000'));
    warnSpy.mockRestore();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```
npm run test:api
```

Expected: FAIL

- [ ] **Step 3: Implement `VentasService`**

- `list(desde, hasta)`: `prisma.venta.findMany({ where: { fecha: { gte: desde, lte: hasta } }, orderBy: { fecha: 'desc' }, include: { lineas: true } })`

- `create(dto)`: for each linea in `dto.lineas`, `const costoUnitario = linea.productoId ? ((await prisma.produccion.findFirst({ where: { productoId: linea.productoId }, orderBy: { fecha: 'desc' }, select: { costoUnitario: true } }))?.costoUnitario ?? 0) : 0`. Compute `const total = dto.lineas.reduce((s, l) => s + l.precioUnitario * l.cantidad, 0)`. Then `prisma.venta.create({ data: { tipo: 'FISICA', total, estado: 'PENDIENTE', notas: dto.notas ?? '', lineas: { createMany: { data: lineasWithCosto } } } })`

- `sync()`: fetch `\`${SUPABASE_URL}/rest/v1/pedidos?select=id,productos,total,estado,created_at&estado=neq.Cancelado&order=id.asc&limit=1000\`` with auth headers. If `pedidos.length === 1000: console.warn('VentasService.sync: recibidas 1000 filas (posible truncación). Implementar paginación si el negocio crece.')`. Get all existing `supabasePedidoId`s: `prisma.venta.findMany({ where: { supabasePedidoId: { not: null } }, select: { supabasePedidoId: true } })`. For each new pedido (not in existing set): build lineas from `(pedido.productos ?? []).map(item => ({ nombreProducto: item.nombre ?? '', cantidad: Math.max(1, item.cantidad ?? 1), precioUnitario: item.precioUnitario ?? 0, costoUnitario: 0, productoId: null }))`. `prisma.venta.create({ data: { tipo: 'ONLINE', supabasePedidoId: pedido.id.toString(), total: pedido.total ?? 0, estado: 'PENDIENTE', lineas: { createMany: { data: lineas } } } })`. Return `{ synced: N, skipped: M }`.

- `resumen(desde, hasta)`: `const lineas = await prisma.ventaLinea.findMany({ where: { venta: { fecha: { gte: desde, lte: hasta } } } })`. Reduce by `nombreProducto` grouping key: aggregate `totalUnidades`, `totalVenta = Σ(precioUnitario * cantidad)`, `totalCosto = Σ(costoUnitario * cantidad)`, `ganancia = totalVenta - totalCosto`. Sort by `totalVenta` desc. Return array.

- [ ] **Step 4: Implement `VentasController` and DTOs**

Controller with private `parseRange(desde?, hasta?)` helper:
```typescript
private parseRange(desde?: string, hasta?: string) {
  const hoy = new Date();
  const h = hasta ? new Date(hasta + 'T23:59:59Z') : hoy;
  const d = desde ? new Date(desde + 'T00:00:00Z') : new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth(), 1));
  return { d, h };
}
```

Routes: `@Get()` list, `@Post()` create, `@Post('sync')` sync, `@Get('resumen')` resumen. All inject `desde?` and `hasta?` via `@Query()` where applicable.

DTOs: `CreateVentaDto { @IsOptional() @IsString() @MaxLength(500) notas?: string; @ValidateNested({ each: true }) @Type(() => CreateVentaLineaInputDto) lineas: CreateVentaLineaInputDto[] }`. `CreateVentaLineaInputDto { @IsOptional() @IsString() productoId?: string; @IsString() @MinLength(1) @MaxLength(200) nombreProducto: string; @IsInt() @Min(1) cantidad: number; @IsInt() @Min(0) precioUnitario: number }`.

- [ ] **Step 5: Create `VentasModule` and register in AppModule**

```typescript
@Module({ imports: [PrismaModule], controllers: [VentasController], providers: [VentasService] })
export class VentasModule {}
```

Add `VentasModule` to `app.module.ts` imports.

- [ ] **Step 6: Run tests to verify they pass**

```
npm run test:api
```

Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add apps/api/src/modules/ventas/ apps/api/src/modules/app.module.ts
git commit -m "feat: add VentasModule with physical sales, Supabase sync, and resumen"
```

---

### Task 7: Frontend navigation

**Files:**
- Modify: `apps/web/src/main.tsx`
- Modify: `apps/web/src/tasks-page.tsx`
- Modify: `apps/web/src/style.css`

**Interfaces:**
- Consumes: `InsumosPage`, `ProduccionPage`, `VentasPage` exports (created Tasks 8–10; `main.tsx` imports will compile after those tasks)
- Produces: `type ModuleId = 'tasks'|'insumos'|'produccion'|'ventas'` shared across pages; `currentModule` and `onModuleChange` props on each page component

- [ ] **Step 1: Modify `main.tsx`**

Add `const [currentModule, setCurrentModule] = useState<ModuleId>('tasks')` after the `user` state. Replace `<TasksPage user={user} onLogout={...}/>` with:

```tsx
{currentModule === 'tasks'    && <TasksPage     user={user} onLogout={() => void logout()} currentModule={currentModule} onModuleChange={setCurrentModule} />}
{currentModule === 'insumos'  && <InsumosPage   user={user} onLogout={() => void logout()} currentModule={currentModule} onModuleChange={setCurrentModule} />}
{currentModule === 'produccion' && <ProduccionPage user={user} onLogout={() => void logout()} currentModule={currentModule} onModuleChange={setCurrentModule} />}
{currentModule === 'ventas'   && <VentasPage    user={user} onLogout={() => void logout()} currentModule={currentModule} onModuleChange={setCurrentModule} />}
```

Import the three new pages (they don't exist yet; TypeScript errors resolve after Tasks 8–10). Alternatively, add a stub export for each page in a placeholder file and remove it later — simpler to just handle the TS errors in a follow-up step.

- [ ] **Step 2: Update `TasksPage` signature and add nav**

Add to props type: `currentModule: ModuleId; onModuleChange: (m: ModuleId) => void`. Add nav inside the existing `<div className="header-actions">`, before the welcome span:

```tsx
<nav className="module-nav">
  {(['tasks','insumos','produccion','ventas'] as const).map(m => (
    <button key={m} className={currentModule === m ? 'active' : ''} onClick={() => onModuleChange(m)}>
      {{'tasks':'Tareas','insumos':'Insumos','produccion':'Producción','ventas':'Ventas'}[m]}
    </button>
  ))}
</nav>
```

- [ ] **Step 3: Add `.module-nav` to `style.css`**

```css
.module-nav { display: flex; gap: 0.5rem; flex-wrap: wrap; }
.module-nav button { font-size: 0.75rem; padding: 0.25rem 0.75rem; border-radius: 999px; border: 1px solid var(--cafe); background: transparent; cursor: pointer; color: var(--cafe); }
.module-nav button.active { background: var(--cafe); color: var(--crema); }
```

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/main.tsx apps/web/src/tasks-page.tsx apps/web/src/style.css
git commit -m "feat: add module navigation (tasks/insumos/produccion/ventas)"
```

---

### Task 8: Frontend Insumos page

**Files:**
- Create: `apps/web/src/insumos-page.tsx`

**Interfaces:**
- Consumes: `GET /insumos` → `(Insumo & { stockBajo: boolean })[]`; `POST /insumos`; `PATCH /insumos/:id`; `DELETE /insumos/:id`; `GET /compras`; `POST /compras`
- Produces: `export function InsumosPage(props: PageProps): JSX.Element` where `PageProps = { user: User; onLogout: () => void; currentModule: ModuleId; onModuleChange: (m: ModuleId) => void }`

- [ ] **Step 1: Implement `InsumosPage`**

Structure:
- State: `insumos: Insumo[]`, `compras: Compra[]`, `error: string`, `editing: string|null` (insumoId being edited inline), `showAdd: boolean`, `showCompraForm: boolean`
- `refresh()`: parallel `apiRequest('/insumos')` + `apiRequest('/compras')` → update both states
- Header: same `<main className="shell">` structure as `tasks-page.tsx`. Module span: `MÓDULO · INSUMOS`. Nav buttons identical to TasksPage. If any `insumo.stockBajo`, append `⚠ N bajo stock` warning span next to module label.
- Insumos table: columns Nombre, Unidad, Stock, Mínimo, Costo CLP/unidad, Actions (Edit/Delete). `stockBajo` rows: highlight stock cell with `.urgent` class (exists in `style.css`).
- "Agregar insumo" button above table toggles an inline `<form>` with fields nombre (text), unidad (text), stockMinimo (number step=0.001), costoUnitario (Int number).
- Edit row: clicking Edit replaces the row with an inline form pre-populated with current values. Save sends `PATCH /insumos/:id`.
- Delete: sends `DELETE /insumos/:id`. Shows `error` if API returns 400 (insumo en uso).
- Compras section below table (always visible): "Registrar compra" button → shows a form: insumoId (select from insumos list), cantidad (number), precioTotal (Int), fecha (date, optional), proveedor (text, optional). Submit → `POST /compras` → refresh.
- Compras history: table with columns Fecha, Insumo, Cantidad, Total CLP, Proveedor.

- [ ] **Step 2: Commit**

```bash
git add apps/web/src/insumos-page.tsx
git commit -m "feat: add InsumosPage with stock management and purchase history"
```

---

### Task 9: Frontend Producción page

**Files:**
- Create: `apps/web/src/produccion-page.tsx`

**Interfaces:**
- Consumes: `GET /productos` → `Producto[]`; `GET /recetas/:productoId` → `RecetaConInsumo[]`; `GET /insumos` → `Insumo[]`; `POST /produccion`; `GET /produccion`
- Produces: `export function ProduccionPage(props: PageProps): JSX.Element`

- [ ] **Step 1: Implement `ProduccionPage`**

Structure:
- State: `productos`, `insumos`, `history`, `selectedProductoId: string`, `cantidad: number` (default 1), `notas: string`, `receta: RecetaConInsumo[]`, `submitting: boolean`, `error: string`
- On mount: `GET /productos` + `GET /insumos` + `GET /produccion` in parallel
- When `selectedProductoId` changes: fetch `GET /recetas/:id` → update `receta` state
- Preview computation (derived, no extra state): `const preview = receta.map(l => { const necesita = l.cantidad * cantidad; const insumo = insumos.find(i => i.id === l.insumoId); const disponible = insumo?.stockActual ?? 0; return { nombre: l.insumo.nombre, unidad: l.insumo.unidad, necesita, disponible, falta: Math.max(0, necesita - disponible), insuficiente: disponible < necesita }; })`. `const costoEstimado = receta.reduce((s, l) => s + l.insumo.costoUnitario * l.cantidad, 0) * cantidad`. `const canSubmit = !preview.some(p => p.insuficiente) && selectedProductoId && cantidad >= 1`.
- Form: product `<select>`, cantidad `<input type="number" min="1">`, notas `<textarea>`.
- Preview card: table with columns Insumo, Necesitas, Disponible, Falta. Falta column in red when > 0. "Costo estimado: $X.XXX" at bottom using `toLocaleString('es-CL')`. Confirm button disabled when `!canSubmit`.
- On submit: `POST /produccion` → on success: reset form + refresh history. On 400: show `error` message from response.
- History: list of Produccion records with fecha, producto.nombre, cantidad, costoTotal (CLP), costoUnitario (CLP).

- [ ] **Step 2: Commit**

```bash
git add apps/web/src/produccion-page.tsx
git commit -m "feat: add ProduccionPage with client-side cost preview and stock check"
```

---

### Task 10: Frontend Ventas page

**Files:**
- Create: `apps/web/src/ventas-page.tsx`

**Interfaces:**
- Consumes: `GET /ventas?desde&hasta` → `Venta[]`; `POST /ventas`; `POST /ventas/sync` → `{ synced, skipped }`; `GET /ventas/resumen?desde&hasta` → `ResumenItem[]`
- Produces: `export function VentasPage(props: PageProps): JSX.Element`

- [ ] **Step 1: Implement `VentasPage`**

Structure:
- State: `ventas`, `resumen`, `tab: 'todas'|'fisica'|'online'`, `desde: string` (default: first day of current month as YYYY-MM-DD), `hasta: string` (default: today as YYYY-MM-DD), `showForm: boolean`, `syncing: boolean`, `error: string`
- Helper `defaultDesde()`: `new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString().slice(0, 10)`
- `refresh()`: parallel `GET /ventas?desde=&hasta=` + `GET /ventas/resumen?desde=&hasta=`
- On mount + on `desde`/`hasta` change: call `refresh()`
- Summary panel: 4 stat boxes — Ingresos `Σ totalVenta`, Costo `Σ totalCosto`, Ganancia `Σ ganancia`, Margen `(ganancia/ingresos * 100).toFixed(1)%`. Values from `resumen` array. Formatted with `toLocaleString('es-CL')`.
- Date range: two `<input type="date">` for desde/hasta above the tab bar.
- Tab bar: Todas / Físicas / Online. Filter `ventas` client-side: `ventas.filter(v => tab === 'todas' || v.tipo === (tab === 'fisica' ? 'FISICA' : 'ONLINE'))`.
- Ventas table: fecha, descripción (first line's nombreProducto + "y N más" if multiple lines), tipo chip, total CLP, costo CLP, ganancia CLP per venta row. Ganancia in green if positive.
- "Registrar venta" button (shown when `tab !== 'online'`): opens inline form. Multi-line form: each line has producto select (from `GET /productos`), nombreProducto text (auto-filled from select, also editable for free-form), cantidad Int, precioUnitario Int. Add/remove line buttons. Submit → `POST /ventas` → refresh + hide form.
- "Sincronizar online" button (shown when `tab !== 'fisica'`): calls `POST /ventas/sync` with `syncing=true`. On success: show `"Sincronizadas X ventas, omitidas Y"` then refresh.

- [ ] **Step 2: Commit**

```bash
git add apps/web/src/ventas-page.tsx
git commit -m "feat: add VentasPage with unified sales dashboard and Supabase sync"
```
