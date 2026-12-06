import { FormEvent, useEffect, useState } from 'react';
import { apiRequest } from './notifications';
import { ModuleNav } from './tasks-page';
import type { ModuleId } from './main';

type VentaLinea = { id: string; nombreProducto: string; cantidad: number; precioUnitario: number; costoUnitario: number };
type Venta = { id: string; tipo: 'FISICA' | 'ONLINE'; estado: string; fecha: string; total: number; costoTotal: number; notas: string; lineas: VentaLinea[] };
type Resumen = { productoId: string | null; nombreProducto: string; totalUnidades: number; totalVenta: number; totalCosto: number; ganancia: number };
type Producto = { id: string; nombre: string; precioBase: number };
type User = { displayName: string };

type LineaForm = { productoId: string; nombreProducto: string; cantidad: string; precioUnitario: string };

const ESTADOS: Record<string, string> = { PENDIENTE: 'Pendiente', ENTREGADO: 'Entregado', CANCELADO: 'Cancelado' };
const fmt = (n: number) => new Intl.NumberFormat('es-CL').format(Math.round(n));

export function VentasPage({ user, onLogout, currentModule, onModuleChange }: { user: User; onLogout: () => void; currentModule: ModuleId; onModuleChange: (m: ModuleId) => void }) {
  const [ventas, setVentas] = useState<Venta[]>([]);
  const [resumen, setResumen] = useState<Resumen[]>([]);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [tab, setTab] = useState<'dashboard' | 'nueva' | 'lista'>('dashboard');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [syncMsg, setSyncMsg] = useState('');
  const [lineas, setLineas] = useState<LineaForm[]>([{ productoId: '', nombreProducto: '', cantidad: '1', precioUnitario: '' }]);
  const [notas, setNotas] = useState('');
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');

  async function loadProductos() {
    try {
      await apiRequest('/productos/sync', { method: 'POST' });
      const rp = await apiRequest('/productos');
      if (rp.ok) setProductos(await rp.json());
    } catch { /* non-critical — select seguirá vacío pero la venta puede registrarse */ }
  }

  async function load() {
    const qs = new URLSearchParams();
    if (desde) qs.set('desde', desde);
    if (hasta) qs.set('hasta', hasta);
    const q = qs.toString() ? `?${qs}` : '';
    try {
      const [rv, rr] = await Promise.all([
        apiRequest(`/ventas${q}`),
        apiRequest(`/ventas/resumen${q}`),
      ]);
      if (!rv.ok || !rr.ok) throw new Error();
      setVentas(await rv.json());
      setResumen(await rr.json());
      setError('');
    } catch { setError('No se pudo cargar ventas. Verifica que el servidor esté activo.'); }
  }

  useEffect(() => { void loadProductos(); }, []);
  useEffect(() => { void load(); }, [desde, hasta]);

  async function sync() {
    setBusy(true); setSyncMsg('');
    try {
      const r = await apiRequest('/ventas/sync', { method: 'POST' });
      if (!r.ok) throw new Error();
      const d: { synced: number; skipped: number } = await r.json();
      setSyncMsg(`Sincronizadas ${d.synced} nuevas, ${d.skipped} ya existían.`);
      await load();
    } catch { setSyncMsg('Error al sincronizar con Supabase.'); }
    finally { setBusy(false); }
  }

  function pickProducto(idx: number, pid: string) {
    const p = productos.find(x => x.id === pid);
    setLineas(ls => ls.map((l, i) => i !== idx ? l : { productoId: pid, nombreProducto: p?.nombre ?? '', cantidad: l.cantidad, precioUnitario: String(p?.precioBase ?? '') }));
  }

  function updateLinea(idx: number, field: keyof LineaForm, val: string) {
    setLineas(ls => ls.map((l, i) => i === idx ? { ...l, [field]: val } : l));
  }

  async function crearVenta(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const payload = {
        notas,
        lineas: lineas.map(l => ({
          productoId: l.productoId || undefined,
          nombreProducto: l.nombreProducto,
          cantidad: Number(l.cantidad) || 1,
          precioUnitario: Number(l.precioUnitario) || 0,
        })),
      };
      const r = await apiRequest('/ventas', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      if (!r.ok) throw new Error();
      setLineas([{ productoId: '', nombreProducto: '', cantidad: '1', precioUnitario: '' }]);
      setNotas(''); setTab('lista'); await load();
    } catch { setError('No se pudo crear la venta.'); }
    finally { setBusy(false); }
  }

  const totalVentas = resumen.reduce((s, r) => s + r.totalVenta, 0);
  const totalCosto = resumen.reduce((s, r) => s + r.totalCosto, 0);
  const gananciaTotal = totalVentas - totalCosto;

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
        <p className="eyebrow">VENTAS</p>
        <h2>Panel de<br /><em>ventas</em></h2>
      </section>

      {error && <p className="error">{error}</p>}

      <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 20, flexWrap: 'wrap' }}>
        <div className="filters">
          <button className={tab === 'dashboard' ? 'active' : ''} onClick={() => setTab('dashboard')}>Dashboard</button>
          <button className={tab === 'nueva' ? 'active' : ''} onClick={() => setTab('nueva')}>+ Venta física</button>
          <button className={tab === 'lista' ? 'active' : ''} onClick={() => setTab('lista')}>Historial</button>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginLeft: 'auto' }}>
          <input type="date" value={desde} onChange={e => setDesde(e.target.value)} style={{ padding: '7px 10px', border: '1px solid #e9dfd6', borderRadius: 7, font: '12px DM Sans,sans-serif' }} />
          <span style={{ color: '#85796d', fontSize: 12 }}>→</span>
          <input type="date" value={hasta} onChange={e => setHasta(e.target.value)} style={{ padding: '7px 10px', border: '1px solid #e9dfd6', borderRadius: 7, font: '12px DM Sans,sans-serif' }} />
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button className="secondary" disabled={busy} onClick={() => void sync()}>Sincronizar Supabase</button>
          {syncMsg && <span style={{ fontSize: 11, color: '#4d8060' }}>{syncMsg}</span>}
        </div>
      </div>

      {tab === 'dashboard' && (
        <div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 16, marginBottom: 28 }}>
            {[
              { label: 'Ventas totales', value: `$${fmt(totalVentas)}`, sub: `${ventas.length} pedidos` },
              { label: 'Costo producción', value: `$${fmt(totalCosto)}`, sub: totalVentas > 0 && totalCosto > 0 ? `${Math.round(totalCosto / totalVentas * 100)}% del ingreso` : '—' },
              { label: 'Ganancia estimada', value: `$${fmt(gananciaTotal)}`, sub: totalVentas > 0 ? `Margen ${Math.round(gananciaTotal / totalVentas * 100)}%` : '—', highlight: true },
            ].map(card => (
              <div key={card.label} className="card" style={{ textAlign: 'center', padding: '18px 14px' }}>
                <p className="eyebrow" style={{ marginBottom: 6 }}>{card.label}</p>
                <p style={{ font: `700 24px 'Playfair Display',serif`, margin: '0 0 4px', color: card.highlight ? '#a75940' : '#302820' }}>{card.value}</p>
                <p style={{ font: '11px DM Sans,sans-serif', color: '#85796d', margin: 0 }}>{card.sub}</p>
              </div>
            ))}
          </div>

          {resumen.length === 0 && <div className="empty"><span>📊</span><b>Sin datos</b><p>Registra ventas o sincroniza con Supabase.</p></div>}
          {resumen.length > 0 && (
            <div className="card" style={{ padding: 20 }}>
              <p className="eyebrow" style={{ marginBottom: 12 }}>POR PRODUCTO</p>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                <thead><tr style={{ color: '#a45c43' }}>
                  <th style={{ textAlign: 'left', paddingBottom: 8 }}>Producto</th>
                  <th style={{ textAlign: 'right', paddingBottom: 8 }}>Unidades</th>
                  <th style={{ textAlign: 'right', paddingBottom: 8 }}>Venta</th>
                  <th style={{ textAlign: 'right', paddingBottom: 8 }}>Costo</th>
                  <th style={{ textAlign: 'right', paddingBottom: 8 }}>Ganancia</th>
                </tr></thead>
                <tbody>
                  {resumen.map(r => (
                    <tr key={r.productoId ?? r.nombreProducto} style={{ borderTop: '1px solid #f0e8e0' }}>
                      <td style={{ padding: '8px 0', color: '#302820' }}>{r.nombreProducto}</td>
                      <td style={{ textAlign: 'right', color: '#85796d' }}>{r.totalUnidades}</td>
                      <td style={{ textAlign: 'right' }}>${fmt(r.totalVenta)}</td>
                      <td style={{ textAlign: 'right', color: '#85796d' }}>${fmt(r.totalCosto)}</td>
                      <td style={{ textAlign: 'right', color: r.ganancia >= 0 ? '#4d8060' : '#a34332', fontWeight: 600 }}>${fmt(r.ganancia)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'nueva' && (
        <form className="card form" style={{ maxWidth: 480 }} onSubmit={crearVenta}>
          <h3>Venta física</h3>
          {lineas.map((l, idx) => (
            <div key={idx} style={{ borderTop: idx > 0 ? '1px solid #f0e8e0' : undefined, paddingTop: idx > 0 ? 12 : 0 }}>
              <label>Producto
                <select value={l.productoId} onChange={e => pickProducto(idx, e.target.value)}>
                  <option value="">Sin vincular (escribe nombre)</option>
                  {productos.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                </select>
              </label>
              {!l.productoId && (
                <label>Nombre del producto<input value={l.nombreProducto} onChange={e => updateLinea(idx, 'nombreProducto', e.target.value)} required maxLength={200} /></label>
              )}
              <div className="row">
                <label>Cantidad<input type="number" min="1" step="1" value={l.cantidad} onChange={e => updateLinea(idx, 'cantidad', e.target.value)} required /></label>
                <label>Precio unitario ($)<input type="number" min="0" step="1" value={l.precioUnitario} onChange={e => updateLinea(idx, 'precioUnitario', e.target.value)} required /></label>
              </div>
              {lineas.length > 1 && <button type="button" className="text-button" style={{ color: '#a34332' }} onClick={() => setLineas(ls => ls.filter((_, i) => i !== idx))}>Quitar línea</button>}
            </div>
          ))}
          <button type="button" className="secondary" style={{ marginBottom: 12 }} onClick={() => setLineas(ls => [...ls, { productoId: '', nombreProducto: '', cantidad: '1', precioUnitario: '' }])}>+ Agregar producto</button>
          <label>Notas<textarea value={notas} onChange={e => setNotas(e.target.value)} maxLength={500} rows={2} /></label>
          <button className="primary" disabled={busy}>Registrar venta <span>＋</span></button>
        </form>
      )}

      {tab === 'lista' && (
        <section className="list">
          <div className="list-head"><div><p className="eyebrow">HISTORIAL</p><h3>Ventas <span>{ventas.length}</span></h3></div></div>
          {ventas.length === 0 && <div className="empty"><span>🛍️</span><b>Sin ventas</b><p>Registra una venta física o sincroniza con Supabase.</p></div>}
          {ventas.map(v => (
            <article key={v.id} className="task">
              <div className="task-copy">
                <b>{v.tipo === 'ONLINE' ? '🌐 Online' : '🏪 Físico'} — ${fmt(v.total)}</b>
                <div className="chips">
                  <span>{ESTADOS[v.estado] ?? v.estado}</span>
                  <span>{new Date(v.fecha).toLocaleDateString('es-CL', { timeZone: 'UTC' })}</span>
                  {v.lineas.map(l => <span key={l.id}>{l.nombreProducto} ×{l.cantidad}</span>)}
                </div>
                {v.notas && <p>{v.notas}</p>}
              </div>
            </article>
          ))}
        </section>
      )}

      <footer>Dulce Emma Manager <span>·</span> Tu espacio de trabajo compartido</footer>
    </main>
  );
}
