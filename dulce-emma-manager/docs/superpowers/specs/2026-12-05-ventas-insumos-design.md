# Diseño: Módulos de Insumos y Ventas — Dulce Emma Manager

**Fecha:** 2026-12-05  
**Estado:** Pendiente de aprobación

---

## Intención y por qué

Dulce Emma opera con dos canales de venta: una tienda online (dulceemma.cl → Supabase) y ventas físicas en punto de venta. Hoy no existe ningún sistema que unifique ambas fuentes, calcule el costo de producción por producto, ni contraste ese costo contra el precio de venta. El resultado es que no se conoce la ganancia real por producto.

Este diseño agrega tres módulos al manager:

1. **Insumos** — inventario de ingredientes con compras y alertas de stock mínimo.
2. **Producción** — registro de lotes producidos, que descuenta insumos según receta y calcula el costo.
3. **Ventas** — ventas físicas manuales más sync de ventas online desde Supabase, con vista de ganancia por producto.

---

## Metas

- Saber cuánto cuesta producir cada producto.
- Saber la ganancia real por unidad vendida (precio − costo).
- Ver todas las ventas (físicas + online) en un solo lugar.
- Saber cuándo un insumo está por debajo del stock mínimo.
- Registrar compras de insumos y que el stock suba automáticamente.
- Accesible desde celular (Android e iOS via PWA).

## No-metas

- No reemplaza la gestión de pedidos del sitio público (eso sigue en `/admin` de dulceemma.cl).
- No genera facturas ni comprobantes.
- No sincroniza stock de insumos con el sitio público.
- No admite múltiples usuarios con roles distintos (hoy son dos usuarios: YOU y WIFE).

## Anti-metas (qué haría que esto fracase aunque funcione)

- Que registrar una producción lleve más de 30 segundos.
- Que haya que ingresar los productos dos veces (por eso se sincronizan desde Supabase).

---

## Restricciones

- Stack fijo: NestJS + Prisma + PostgreSQL (backend), React + TypeScript (frontend).
- Sin librerías de UI externas — el proyecto usa CSS propio, seguir el mismo patrón.
- Precios en CLP sin decimales (Int en la DB).
- El manager no tiene `SUPABASE_URL` ni `SUPABASE_SERVICE_KEY` todavía — hay que agregarlos al `.env`.
- El manager no tiene router en el frontend — la navegación entre módulos se maneja con estado local en `main.tsx`.

---

## Approaches considerados

### Sincronización de productos con Supabase

**A — Consulta directa a Supabase en cada request**  
Sin copia local. El manager llama a Supabase cada vez que necesita un producto.  
Descartado: si Supabase tiene un corte, no se puede registrar producción ni ventas.

**B — Sync automático por cron**  
Un job corre cada hora y actualiza la copia local.  
Descartado: agrega infraestructura innecesaria para un catálogo que cambia pocas veces al mes.

**C — Copia local + botón "Sincronizar" (elegida)**  
Los productos viven en la DB del manager (Prisma). Un endpoint `POST /productos/sync` hace el pull desde Supabase y upsert local. Se llama desde un botón en la UI y automáticamente en el primer arranque si no hay productos. Las queries operativas son siempre locales.

---

## Modelo de datos (adiciones al schema Prisma)

```prisma
// ─── CATÁLOGO (sincronizado desde Supabase) ───────────────────────────────

model Producto {
  id            String   @id @default(cuid())
  supabaseId    Int      @unique          // productos.id en Supabase
  nombre        String   @db.VarChar(200)
  categoria     String   @db.VarChar(100)
  precioBase    Int                       // CLP, precio de venta principal
  activo        Boolean  @default(true)
  syncedAt      DateTime @default(now())

  recetaLineas  RecetaLinea[]
  producciones  Produccion[]
  ventaLineas   VentaLinea[]
}

// ─── INSUMOS ──────────────────────────────────────────────────────────────

model Insumo {
  id            String   @id @default(cuid())
  nombre        String   @db.VarChar(200)
  unidad        String   @db.VarChar(20)  // "kg", "g", "L", "mL", "unidad"
  stockActual   Float    @default(0)
  stockMinimo   Float    @default(0)
  costoUnitario Int      @default(0)      // CLP por unidad de medida
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  recetaLineas  RecetaLinea[]
  compras       CompraInsumo[]
}

// ─── RECETA (insumos por producto) ────────────────────────────────────────

model RecetaLinea {
  id          String   @id @default(cuid())
  productoId  String
  insumoId    String
  cantidad    Float    // cantidad de insumo por unidad de producto producida

  producto    Producto @relation(fields: [productoId], references: [id], onDelete: Cascade)
  insumo      Insumo   @relation(fields: [insumoId], references: [id], onDelete: Cascade)

  @@unique([productoId, insumoId])
}

// ─── PRODUCCIÓN ───────────────────────────────────────────────────────────

model Produccion {
  id              String   @id @default(cuid())
  productoId      String
  cantidad        Int      // unidades producidas
  costoTotal      Int      // CLP — calculado al registrar: Σ(insumo.costoUnitario × receta.cantidad) × cantidad
  costoUnitario   Int      // costoTotal / cantidad — se guarda para historial
  fecha           DateTime @default(now())
  notas           String   @default("") @db.VarChar(500)

  producto        Producto @relation(fields: [productoId], references: [id])

  @@index([productoId, fecha])
}

// ─── COMPRAS DE INSUMO ────────────────────────────────────────────────────

model CompraInsumo {
  id          String   @id @default(cuid())
  insumoId    String
  cantidad    Float
  precioTotal Int      // CLP total pagado por la compra
  fecha       DateTime @default(now())
  proveedor   String   @default("") @db.VarChar(200)
  notas       String   @default("") @db.VarChar(500)

  insumo      Insumo   @relation(fields: [insumoId], references: [id])

  @@index([insumoId, fecha])
}

// ─── VENTAS ───────────────────────────────────────────────────────────────

enum VentaTipo {
  FISICA
  ONLINE
}

enum VentaEstado {
  PENDIENTE
  ENTREGADO
  CANCELADO
}

model Venta {
  id               String      @id @default(cuid())
  tipo             VentaTipo
  supabasePedidoId String?     @unique   // referencia al pedido online (solo ONLINE)
  fecha            DateTime    @default(now())
  estado           VentaEstado @default(PENDIENTE)
  total            Int         // CLP — suma de precioUnitario × cantidad
  costoTotal       Int         @default(0) // CLP — suma de costoUnitario × cantidad
  notas            String      @default("") @db.VarChar(500)

  lineas           VentaLinea[]

  @@index([fecha, tipo])
}

model VentaLinea {
  id             String    @id @default(cuid())
  ventaId        String
  productoId     String?   // null si es promo/combo sin productoId registrado en manager
  nombreProducto String    @db.VarChar(200)  // desnormalizado para historial estable
  cantidad       Int
  precioUnitario Int       // precio de venta CLP
  costoUnitario  Int       @default(0) // costo de producción más reciente al registrar la venta

  venta          Venta     @relation(fields: [ventaId], references: [id], onDelete: Cascade)
  producto       Producto? @relation(fields: [productoId], references: [id])

  @@index([ventaId])
}
```

---

## Módulos de API (NestJS)

Cada módulo sigue el patrón `controller → service → prisma` del módulo Tasks existente. Todos protegidos con `@UseGuards(AuthGuard)`.

### `ProductosModule`
- `GET /productos` — lista productos sincronizados
- `POST /productos/sync` — pull desde Supabase, upsert por `supabaseId`

**Lógica de sync:** llama `GET https://<SUPABASE_URL>/rest/v1/productos?select=id,nombre,categoria,precio,activo` con header `apikey: SUPABASE_SERVICE_KEY`. Hace upsert en la tabla local. Devuelve `{ synced: N, total: N }`.

### `InsumosModule`
- `GET /insumos` — lista todos (incluye `stockBajo: stockActual < stockMinimo`)
- `POST /insumos` — crear
- `PATCH /insumos/:id` — editar nombre, unidad, stockMinimo, costoUnitario
- `DELETE /insumos/:id` — solo si no tiene recetaLineas ni compras

### `RecetasModule`
- `GET /recetas/:productoId` — líneas de receta de un producto
- `PUT /recetas/:productoId` — reemplaza todas las líneas de receta (array de `{insumoId, cantidad}`)

### `ProduccionModule`
- `GET /produccion` — historial, ordenado por fecha desc
- `POST /produccion` — registrar lote

**Lógica al registrar producción:**
1. Leer receta del producto.
2. Para cada línea: `consumo = receta.cantidad × produccion.cantidad`. Verificar que `insumo.stockActual >= consumo` (devolver 400 si no alcanza).
3. Calcular `costoTotal = Σ(insumo.costoUnitario × receta.cantidad) × produccion.cantidad`.
4. En una transacción Prisma: crear `Produccion` + decrementar `stockActual` de cada insumo.

### `ComprasModule`
- `GET /compras` — historial de compras
- `POST /compras` — registrar compra

**Lógica al registrar compra:**
En una transacción: crear `CompraInsumo` + incrementar `insumo.stockActual`. Opcionalmente actualizar `insumo.costoUnitario = precioTotal / cantidad` (el builder decide si es precio promedio ponderado o simplemente reemplazar — recomendación: reemplazar, más simple y útil para precios actuales).

### `VentasModule`
- `GET /ventas` — lista unificada con ganancia calculada
- `POST /ventas` — registrar venta física
- `POST /ventas/sync` — pull de pedidos Supabase → upsert como ventas ONLINE
- `GET /ventas/resumen` — totales por período: ingresos, costo, ganancia, por producto

**Lógica al registrar venta física:**
Para cada línea, buscar el `costoUnitario` de la última `Produccion` del producto (`findFirst orderBy fecha desc`). Si no hay producción registrada, `costoUnitario = 0`.

**Lógica de sync online:**
Llama `GET /rest/v1/pedidos?select=id,productos,total,estado,created_at` a Supabase. Filtra `estado != 'Cancelado'`. Por cada pedido nuevo (no existe `supabasePedidoId`): crea `Venta(tipo: ONLINE)` con sus `VentaLinea`s. Matchea `item.productoId` → `Producto.supabaseId` para linkear el producto local. `costoUnitario` se busca igual que en ventas físicas.

---

## Frontend — navegación entre módulos

`main.tsx` agrega un estado `currentModule: 'tasks' | 'insumos' | 'produccion' | 'ventas'` tras el login. El header muestra botones de navegación entre módulos. Cada módulo es un componente de página propio (`insumos-page.tsx`, etc.) con el mismo patrón que `tasks-page.tsx`.

### Vistas por módulo

**Insumos** — tabla de ingredientes con nombre, unidad, stock actual, stock mínimo (rojo si está por debajo), costo. Formulario inline para agregar/editar. Sección de historial de compras abajo. Botón "Registrar compra" abre un mini-formulario.

**Producción** — selector de producto + cantidad + notas. Vista previa del costo calculado antes de confirmar (simula el descuento sin guardarlo). Al confirmar: crea el registro y muestra stock resultante. Historial de producciones abajo.

**Ventas** — tab "Físicas" / "Online" / "Todas". Lista de ventas con columnas: fecha, producto/descripción, cantidad, precio, costo, ganancia. Botón "Sincronizar online" en el tab Online. Botón "Nueva venta" en Físicas abre formulario de líneas (mismo patrón que el formulario de pedidos del sitio). Panel de resumen arriba: ingresos totales, costo total, ganancia total para el período seleccionado (semana / mes / todo).

---

## Decisiones del builder (resueltas en revisión)

**Estructura de `pedidos.productos` en Supabase** (confirmada por código existente):
```json
{ "productoId": 4, "nombre": "Galleta NY...", "cantidad": 2, "precioUnitario": 3500 }
{ "productoId": null, "promocionId": 1, "nombre": "2x Choco Chips...", "cantidad": 1, "precioUnitario": 6500 }
{ "productoId": null, "comboId": "combo-clasicas", "nombre": "2 Galletas...", "cantidad": 1, "precioUnitario": 6500 }
```
El sync usa `item.productoId` para matchear con `Producto.supabaseId`. Items con `productoId: null` (promos/combos) crean `VentaLinea` con `productoId: null` y `nombreProducto` del campo `nombre`.

**Stock insuficiente en producción:** preview es 100% client-side. El frontend llama `GET /recetas/:productoId` y `GET /insumos`, hace la aritmética local, y deshabilita el botón "Confirmar" si algún insumo no alcanza (mostrando cuál y cuánto falta). La API sigue devolviendo 400 como guardia final.

**Ventana por defecto en `GET /ventas`:** mes en curso (`desde` = primer día del mes actual, `hasta` = hoy). Acepta query params opcionales `?desde=YYYY-MM-DD&hasta=YYYY-MM-DD` para cambiar el rango. Mismo criterio para `GET /ventas/resumen`.

## Lo que queda para el builder

- `costoUnitario` al registrar compra: reemplazar el valor en `Insumo` (no promedio ponderado). Más simple y refleja el precio actual del mercado.
- CSS de páginas nuevas: seguir el mismo patrón de `tasks-page.tsx`.
- Resumen de ventas: siempre global (no por usuario), es un negocio compartido.
- Badge de stock bajo: indicador rojo en el ítem de nav "Insumos" cuando algún insumo esté por debajo del mínimo.
