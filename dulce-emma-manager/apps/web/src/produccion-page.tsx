import { FormEvent, useEffect, useState } from 'react';
import { apiRequest } from './notifications';
import { ModuleNav } from './tasks-page';
import type { ModuleId } from './main';

type Producto = { id: string; nombre: string; categoria: string; precioBase: number; stockActual: number };
type RecetaLinea = { id: string; insumoId: string; cantidad: number; insumo: { nombre: string; unidad: string; costoUnitario: number } };
type Produccion = { id: string; productoId: string; cantidad: number; costoTotal: number; costoUnitario: number; fecha: string; notas: string; producto?: { nombre: string } };
type Relleno = { id: string; nombre: string; unidad: string; stockActual: number; costoUnitario: number; esRelleno: boolean };
type RecetaRellenoLinea = { id: string; insumoId: string; cantidad: number; insumo: { nombre: string; unidad: string; costoUnitario: number } };
type ProduccionRelleno = { id: string; rellenoId: string; cantidad: number; fecha: string; notas: string; relleno?: { nombre: string; unidad: string } };
type User = { displayName: string };

export function ProduccionPage({ user, onLogout, currentModule, onModuleChange }: { user: User; onLogout: () => void; currentModule: ModuleId; onModuleChange: (m: ModuleId) => void }) {
  const [tab, setTab] = useState<'productos' | 'rellenos'>('productos');
  const [productos, setProductos] = useState<Producto[]>([]);
  const [producciones, setProducciones] = useState<Produccion[]>([]);
  const [receta, setReceta] = useState<RecetaLinea[]>([]);
  const [rendimientoProducto, setRendimientoProducto] = useState(1);
  const [productoId, setProductoId] = useState('');
  const [cantidad, setCantidad] = useState('1');
  const [notas, setNotas] = useState('');
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [syncMsg, setSyncMsg] = useState('');
  const [stockEdit, setStockEdit] = useState<string | null>(null);
  const [stockVal, setStockVal] = useState('');
  // rellenos
  const [rellenos, setRellenos] = useState<Relleno[]>([]);
  const [produccionesRelleno, setProduccionesRelleno] = useState<ProduccionRelleno[]>([]);
  const [recetaRelleno, setRecetaRelleno] = useState<RecetaRellenoLinea[]>([]);
  const [rellenoId, setRellenoId] = useState('');
  const [cantidadRelleno, setCantidadRelleno] = useState('');
  const [notasRelleno, setNotasRelleno] = useState('');
  const [errorRelleno, setErrorRelleno] = useState('');
  const [rendimientoRelleno, setRendimientoRelleno] = useState(1);

  async function load() {
    try {
      const [rp, rh, ri, rhr] = await Promise.all([apiRequest('/productos'), apiRequest('/produccion'), apiRequest('/insumos'), apiRequest('/produccion/relleno')]);
      if (!rp.ok || !rh.ok || !ri.ok || !rhr.ok) throw new Error();
      setProductos(await rp.json());
      setProducciones(await rh.json());
      const allInsumos: Relleno[] = await ri.json();
      setRellenos(allInsumos.filter(i => i.esRelleno));
      setProduccionesRelleno(await rhr.json());
      setError('');
    } catch { setError('No se pudo cargar datos. Verifica que el servidor esté activo.'); }
  }

  async function loadRecetaRelleno(rid: string) {
    if (!rid) { setRecetaRelleno([]); setRendimientoRelleno(1); return; }
    try {
      const r = await apiRequest(`/recetas/relleno/${rid}`);
      if (!r.ok) throw new Error();
      const data: { lineas: RecetaRellenoLinea[]; rendimiento: number } = await r.json();
      setRecetaRelleno(data.lineas);
      setRendimientoRelleno(data.rendimiento);
    } catch { setRecetaRelleno([]); setRendimientoRelleno(1); }
  }

  async function loadReceta(pid: string) {
    if (!pid) { setReceta([]); setOverrides({}); setRendimientoProducto(1); return; }
    try {
      const r = await apiRequest(`/recetas/${pid}`);
      if (!r.ok) throw new Error();
      const data: { lineas: RecetaLinea[]; rendimiento: number } = await r.json();
      setReceta(data.lineas);
      setRendimientoProducto(data.rendimiento);
      setOverrides({});
    } catch { setReceta([]); setRendimientoProducto(1); }
  }

  useEffect(() => { void load(); }, []);
  useEffect(() => { void loadReceta(productoId); }, [productoId]);
  useEffect(() => { void loadRecetaRelleno(rellenoId); }, [rellenoId]);

  const cantNum = Math.max(1, Number(cantidad) || 1);
  const tandasProducto = rendimientoProducto > 0 ? cantNum / rendimientoProducto : 1;

  function effectiveCantidad(linea: RecetaLinea): number {
    const ov = overrides[linea.insumoId];
    return ov !== undefined ? (Number(ov) || 0) : linea.cantidad * tandasProducto;
  }

  const costoEstimado = receta.reduce((s, l) => s + l.insumo.costoUnitario * effectiveCantidad(l), 0);

  async function registrar(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const insumoOverrides = receta
        .filter(l => overrides[l.insumoId] !== undefined && Number(overrides[l.insumoId]) > 0)
        .map(l => ({ insumoId: l.insumoId, cantidadUsada: Number(overrides[l.insumoId]) }));
      const body: any = { productoId, cantidad: cantNum, notas };
      if (insumoOverrides.length > 0) body.insumoOverrides = insumoOverrides;
      const r = await apiRequest('/produccion', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (!r.ok) { const d = await r.json().catch(() => ({})); const msg = (d as any).message; setError(Array.isArray(msg) ? msg.join(', ') : (msg ?? 'Error al registrar.')); return; }
      setProductoId(''); setCantidad('1'); setNotas(''); setReceta([]); setOverrides({}); await load();
    } catch { setError('No se pudo registrar la producción.'); }
    finally { setBusy(false); }
  }

  async function registrarRelleno(e: FormEvent) {
    e.preventDefault(); setBusy(true); setErrorRelleno('');
    try {
      const r = await apiRequest('/produccion/relleno', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rellenoId, cantidad: Number(cantidadRelleno), notas: notasRelleno }) });
      if (!r.ok) { const d = await r.json().catch(() => ({})); const msg = (d as any).message; setErrorRelleno(Array.isArray(msg) ? msg.join(', ') : (msg ?? 'Error al registrar.')); return; }
      setRellenoId(''); setCantidadRelleno(''); setNotasRelleno(''); setRecetaRelleno([]); await load();
    } catch { setErrorRelleno('No se pudo registrar la producción.'); }
    finally { setBusy(false); }
  }

  const fmt = (n: number) => new Intl.NumberFormat('es-CL').format(Math.round(n));

  return (
    <main className="shell">
      <header>
        <div className="brand"><span className="mark">DE</span><div><small>DULCE EMMA</small><h1>Manager</h1></div></div>
        <div className="header-actions">
          <ModuleNav currentModule={currentModule} onModuleChange={onModuleChange} />
          <span className="welcome">{user.displayName}</span>
          <button className="text-button" onClick={onLogout}>Salir</button>
        </div>
      </header>

      <section className="intro">
        <p className="eyebrow">PRODUCCIÓN</p>
        <h2>Registrar<br /><em>producción</em></h2>
        <div style={{ marginTop: '12px', display: 'flex', alignItems: 'center', gap: '12px' }}>
          <button type="button" className="secondary" onClick={async () => {
            setSyncMsg(''); setBusy(true);
            try {
              const r = await apiRequest('/productos/sync', { method: 'POST' });
              const d = await r.json().catch(() => ({}));
              setSyncMsg((d as any).message ?? 'Sincronizado.');
              await load();
            } catch { setSyncMsg('Error al sincronizar.'); }
            finally { setBusy(false); }
          }} disabled={busy}>Sincronizar productos</button>
          {syncMsg && <span style={{ fontSize: '13px', color: '#8b7d71' }}>{syncMsg}</span>}
        </div>
      </section>

      {error && <p className="error">{error}</p>}

      <div className="filters" style={{ marginBottom: 20 }}>
        <button className={tab === 'productos' ? 'active' : ''} onClick={() => setTab('productos')}>Productos</button>
        <button className={tab === 'rellenos' ? 'active' : ''} onClick={() => setTab('rellenos')}>Rellenos</button>
      </div>

      {tab === 'rellenos' && (
        <div className="layout">
          <form className="card form" onSubmit={registrarRelleno}>
            <h3>Producir relleno</h3>
            <label>Relleno
              <select value={rellenoId} onChange={e => setRellenoId(e.target.value)} required>
                <option value="">Selecciona…</option>
                {rellenos.map(r => <option key={r.id} value={r.id}>{r.nombre} ({r.unidad})</option>)}
              </select>
            </label>
            <label>Cantidad a producir<input type="number" min="0.001" step="any" value={cantidadRelleno} onChange={e => setCantidadRelleno(e.target.value)} required placeholder={`en ${rellenos.find(r => r.id === rellenoId)?.unidad ?? 'unidades'}`} /></label>
            <label>Notas<textarea value={notasRelleno} onChange={e => setNotasRelleno(e.target.value)} maxLength={500} rows={2} /></label>

            {recetaRelleno.length > 0 && (
              <div style={{ margin: '14px 0 10px' }}>
                <p className="eyebrow" style={{ marginBottom: 4 }}>INSUMOS A CONSUMIR</p>
                {(() => {
                  const cant = Number(cantidadRelleno) || 0;
                  const tandas = rendimientoRelleno > 0 ? cant / rendimientoRelleno : 0;
                  const costoTotal = recetaRelleno.reduce((s, l) => s + l.insumo.costoUnitario * l.cantidad * tandas, 0);
                  return (
                    <>
                      <p style={{ fontSize: 11, color: '#85796d', margin: '0 0 10px' }}>
                        Receta rinde {rendimientoRelleno} unidades por tanda
                        {cant > 0 && <> · <b style={{ color: '#a75940' }}>{tandas % 1 === 0 ? tandas : tandas.toFixed(2)} tanda{tandas !== 1 ? 's' : ''}</b></>}
                      </p>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                        <thead><tr style={{ color: '#a45c43' }}><th style={{ textAlign: 'left', paddingBottom: 6 }}>Insumo</th><th style={{ textAlign: 'right', paddingBottom: 6 }}>Cantidad</th><th style={{ textAlign: 'right', paddingBottom: 6 }}>Costo</th></tr></thead>
                        <tbody>
                          {recetaRelleno.map(l => {
                            const consumo = l.cantidad * tandas;
                            return (
                              <tr key={l.insumoId} style={{ borderTop: '1px solid #f0e8e0' }}>
                                <td style={{ padding: '7px 0', color: '#302820' }}>{l.insumo.nombre}</td>
                                <td style={{ textAlign: 'right', padding: '4px 0 4px 8px', color: '#302820' }}>{fmt(consumo)} {l.insumo.unidad}</td>
                                <td style={{ textAlign: 'right', color: '#302820', paddingLeft: 10 }}>${fmt(l.insumo.costoUnitario * consumo)}</td>
                              </tr>
                            );
                          })}
                          <tr style={{ borderTop: '2px solid #e8d9cc', fontWeight: 700 }}>
                            <td colSpan={2} style={{ padding: '8px 0', fontSize: 12 }}>Costo estimado</td>
                            <td style={{ textAlign: 'right', color: '#a75940' }}>${fmt(costoTotal)}</td>
                          </tr>
                        </tbody>
                      </table>
                    </>
                  );
                })()}
              </div>
            )}
            {recetaRelleno.length === 0 && rellenoId && <p style={{ fontSize: 12, color: '#85796d', margin: '10px 0' }}>Este relleno no tiene receta. Se incrementará el stock sin descontar insumos.</p>}
            {errorRelleno && <p className="error">{errorRelleno}</p>}
            <button className="primary" disabled={busy || !rellenoId || !cantidadRelleno}>Producir relleno <span>＋</span></button>
          </form>

          <section className="list">
            <div className="list-head"><div><p className="eyebrow">HISTORIAL</p><h3>Rellenos producidos</h3></div></div>
            {produccionesRelleno.length === 0 && <div className="empty"><span>🫙</span><b>Sin registros</b><p>Registra tu primera producción de relleno.</p></div>}
            {produccionesRelleno.map(p => (
              <article key={p.id} className="task">
                <div className="task-copy">
                  <b>{p.relleno?.nombre ?? p.rellenoId}</b>
                  <div className="chips">
                    <span>×{fmt(p.cantidad)} {p.relleno?.unidad ?? ''}</span>
                    <span>{new Date(p.fecha).toLocaleDateString('es-CL', { timeZone: 'UTC' })}</span>
                  </div>
                  {p.notas && <p>{p.notas}</p>}
                </div>
              </article>
            ))}
          </section>
        </div>
      )}

      {tab === 'productos' && (
      <div className="layout">
        <form className="card form" onSubmit={registrar}>
          <h3>Nueva producción</h3>
          <label>Producto
            <select value={productoId} onChange={e => setProductoId(e.target.value)} required>
              <option value="">Selecciona…</option>
              {productos.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
            </select>
          </label>
          {productoId && (() => {
            const p = productos.find(x => x.id === productoId);
            if (!p) return null;
            return stockEdit === productoId ? (
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', margin: '4px 0 8px' }}>
                <input type="number" min="0" step="any" value={stockVal} onChange={e => setStockVal(e.target.value)} style={{ flex: 1 }} autoFocus />
                <button type="button" className="primary" style={{ padding: '6px 14px' }} disabled={busy} onClick={async () => {
                  setBusy(true);
                  await apiRequest(`/productos/${productoId}/stock`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ stock: Number(stockVal) }) });
                  await load(); setStockEdit(null); setBusy(false);
                }}>Guardar</button>
                <button type="button" style={{ padding: '6px 10px' }} onClick={() => setStockEdit(null)}>✕</button>
              </div>
            ) : (
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, color: '#85796d', margin: '4px 0 8px' }}>
                <span>Stock actual: <b style={{ color: '#a45c43' }}>{fmt(p.stockActual)} ud</b></span>
                <button type="button" style={{ fontSize: 11, padding: '3px 10px' }} onClick={() => { setStockVal(String(p.stockActual)); setStockEdit(productoId); }}>Ajustar</button>
              </div>
            );
          })()}
          <label>Cantidad a producir<input type="number" min="1" step="1" value={cantidad} onChange={e => setCantidad(e.target.value)} required /></label>
          <label>Notas<textarea value={notas} onChange={e => setNotas(e.target.value)} maxLength={500} rows={2} /></label>

          {receta.length > 0 && (
            <div style={{ margin: '14px 0 10px' }}>
              <p className="eyebrow" style={{ marginBottom: 4 }}>INSUMOS A CONSUMIR</p>
              <p style={{ fontSize: 11, color: '#85796d', margin: '0 0 10px' }}>
                Receta rinde {rendimientoProducto} unidades por tanda
                {cantNum > 0 && <> · <b style={{ color: '#a75940' }}>{tandasProducto % 1 === 0 ? tandasProducto : tandasProducto.toFixed(2)} tanda{tandasProducto !== 1 ? 's' : ''}</b></>}
                {' · '}Ajusta cantidades si difiere.
              </p>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                <thead><tr style={{ color: '#a45c43' }}><th style={{ textAlign: 'left', paddingBottom: 6 }}>Insumo</th><th style={{ textAlign: 'right', paddingBottom: 6 }}>Cantidad</th><th style={{ textAlign: 'right', paddingBottom: 6 }}>Costo</th></tr></thead>
                <tbody>
                  {receta.map(l => {
                    const eff = effectiveCantidad(l);
                    const costo = l.insumo.costoUnitario * eff;
                    const isOverridden = overrides[l.insumoId] !== undefined;
                    return (
                      <tr key={l.insumoId} style={{ borderTop: '1px solid #f0e8e0' }}>
                        <td style={{ padding: '7px 0', color: '#302820' }}>{l.insumo.nombre}</td>
                        <td style={{ textAlign: 'right', padding: '4px 0 4px 8px' }}>
                          <input
                            type="number" min="0" step="any"
                            value={overrides[l.insumoId] ?? String(+(l.cantidad * tandasProducto).toFixed(4))}
                            style={{ width: 72, padding: '5px 7px', border: `1px solid ${isOverridden ? '#a75940' : '#e9dfd6'}`, borderRadius: 6, font: '12px DM Sans,sans-serif', textAlign: 'right' }}
                            onChange={e => setOverrides(ov => ({ ...ov, [l.insumoId]: e.target.value }))}
                          />
                          <span style={{ marginLeft: 4, color: '#85796d' }}>{l.insumo.unidad}</span>
                        </td>
                        <td style={{ textAlign: 'right', color: '#302820', paddingLeft: 10 }}>${fmt(costo)}</td>
                      </tr>
                    );
                  })}
                  <tr style={{ borderTop: '2px solid #e8d9cc', fontWeight: 700 }}>
                    <td colSpan={2} style={{ padding: '8px 0', fontSize: 12 }}>Costo estimado total</td>
                    <td style={{ textAlign: 'right', color: '#a75940' }}>${fmt(costoEstimado)}</td>
                  </tr>
                  <tr>
                    <td colSpan={2} style={{ fontSize: 11, color: '#85796d' }}>Costo por unidad</td>
                    <td style={{ textAlign: 'right', fontSize: 11, color: '#85796d' }}>${fmt(cantNum > 0 ? costoEstimado / cantNum : 0)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          {receta.length === 0 && productoId && (
            <p style={{ fontSize: 12, color: '#85796d', margin: '10px 0' }}>Este producto no tiene receta guardada. Se registrará la producción sin descuento de insumos.</p>
          )}

          <button className="primary" disabled={busy || !productoId}>Registrar producción <span>＋</span></button>
        </form>

        <section className="list">
          <div className="list-head"><div><p className="eyebrow">HISTORIAL</p><h3>Producciones recientes</h3></div></div>
          {producciones.length === 0 && <div className="empty"><span>🍰</span><b>Sin registros</b><p>Registra tu primera producción.</p></div>}
          {producciones.map(p => (
            <article key={p.id} className="task">
              <div className="task-copy">
                <b>{p.producto?.nombre ?? p.productoId}</b>
                <div className="chips">
                  <span>×{p.cantidad} unidades</span>
                  <span>Costo total: ${fmt(p.costoTotal)}</span>
                  <span>$/u: ${fmt(p.costoUnitario)}</span>
                  <span>{new Date(p.fecha).toLocaleDateString('es-CL', { timeZone: 'UTC' })}</span>
                </div>
                {p.notas && <p>{p.notas}</p>}
              </div>
            </article>
          ))}
        </section>
      </div>
      )}

      <footer>Dulce Emma Manager <span>·</span> Tu espacio de trabajo compartido</footer>
    </main>
  );
}
