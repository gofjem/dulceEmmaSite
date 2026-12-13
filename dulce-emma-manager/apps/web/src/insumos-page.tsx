import { FormEvent, useEffect, useState } from 'react';
import { apiRequest } from './notifications';
import { ModuleNav } from './tasks-page';
import type { ModuleId } from './main';

type Insumo = { id: string; nombre: string; unidad: string; stockActual: number; stockMinimo: number; costoUnitario: number; stockBajo: boolean; esRelleno: boolean; unidadCompra: string; cantPorUnidad: number };
type Compra = { id: string; insumoId: string; cantidad: number; precioTotal: number; proveedor: string; fecha: string };
type Producto = { id: string; nombre: string };
type LineaEdit = { insumoId: string; cantidad: string };
type User = { displayName: string };

export function InsumosPage({ user, onLogout, currentModule, onModuleChange }: { user: User; onLogout: () => void; currentModule: ModuleId; onModuleChange: (m: ModuleId) => void }) {
  const [insumos, setInsumos] = useState<Insumo[]>([]);
  const [compras, setCompras] = useState<Compra[]>([]);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'stock' | 'compras' | 'recetas'>('stock');
  const [recetaTipo, setRecetaTipo] = useState<'producto' | 'relleno'>('producto');
  const [recetaProductoId, setRecetaProductoId] = useState('');
  const [recetaLineas, setRecetaLineas] = useState<LineaEdit[]>([]);
  const [rendimientoProductoEdit, setRendimientoProductoEdit] = useState('1');
  const [recetaRellenoId, setRecetaRellenoId] = useState('');
  const [recetaRellenoLineas, setRecetaRellenoLineas] = useState<LineaEdit[]>([]);
  const [recetaRellenoMsg, setRecetaRellenoMsg] = useState('');
  const [rendimientoEdit, setRendimientoEdit] = useState('1');
  const [recetaMsg, setRecetaMsg] = useState('');
  const [editId, setEditId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ nombre: '', unidad: 'g', stockMinimo: '', unidadCompra: '', cantPorUnidad: '' });
  const [compraInsumoId, setCompraInsumoId] = useState('');
  const [compraForm, setCompraForm] = useState({ cantidad: '', numPaquetes: '', precioTotal: '', proveedor: '', fecha: '' });
  const [busy, setBusy] = useState(false);
  const [syncMsg, setSyncMsg] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [newForm, setNewForm] = useState({ nombre: '', unidad: 'g', stockMinimo: '', esRelleno: false, unidadCompra: '', cantPorUnidad: '' });

  async function load() {
    try {
      const [ri, rc, rp] = await Promise.all([apiRequest('/insumos'), apiRequest('/compras'), apiRequest('/productos')]);
      if (!ri.ok || !rc.ok || !rp.ok) throw new Error();
      setInsumos(await ri.json());
      setCompras(await rc.json());
      setProductos(await rp.json());
      setError('');
    } catch { setError('No se pudo cargar insumos. Verifica que el servidor esté activo.'); }
  }
  useEffect(() => { void load(); }, []);

  async function loadReceta(pid: string) {
    if (!pid) { setRecetaLineas([]); setRendimientoProductoEdit('1'); return; }
    try {
      const r = await apiRequest(`/recetas/${pid}`);
      if (!r.ok) { setRecetaLineas([]); setRendimientoProductoEdit('1'); return; }
      const data: { lineas: { insumoId: string; cantidad: number }[]; rendimiento: number } = await r.json();
      setRecetaLineas(data.lineas.map(l => ({ insumoId: l.insumoId, cantidad: String(l.cantidad) })));
      setRendimientoProductoEdit(String(data.rendimiento));
    } catch { setRecetaLineas([]); setRendimientoProductoEdit('1'); }
  }

  async function saveReceta(e: FormEvent) {
    e.preventDefault(); if (!recetaProductoId) return;
    setBusy(true); setRecetaMsg('');
    try {
      const lineas = recetaLineas.filter(l => l.insumoId && Number(l.cantidad) > 0).map(l => ({ insumoId: l.insumoId, cantidad: Number(l.cantidad) }));
      const r = await apiRequest(`/recetas/${recetaProductoId}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lineas, rendimiento: Number(rendimientoProductoEdit) || 1 }) });
      if (!r.ok) { const d = await r.json().catch(() => ({})); setRecetaMsg((d as any).message ?? 'Error al guardar.'); return; }
      setRecetaMsg('Receta guardada.');
    } catch { setRecetaMsg('Error al guardar.'); }
    finally { setBusy(false); }
  }

  async function loadRecetaRelleno(rid: string) {
    if (!rid) { setRecetaRellenoLineas([]); setRendimientoEdit('1'); return; }
    try {
      const r = await apiRequest(`/recetas/relleno/${rid}`);
      if (!r.ok) { setRecetaRellenoLineas([]); setRendimientoEdit('1'); return; }
      const data: { lineas: { insumoId: string; cantidad: number }[]; rendimiento: number } = await r.json();
      setRecetaRellenoLineas(data.lineas.map(l => ({ insumoId: l.insumoId, cantidad: String(l.cantidad) })));
      setRendimientoEdit(String(data.rendimiento));
    } catch { setRecetaRellenoLineas([]); setRendimientoEdit('1'); }
  }

  async function saveRecetaRelleno(e: FormEvent) {
    e.preventDefault(); if (!recetaRellenoId) return;
    setBusy(true); setRecetaRellenoMsg('');
    try {
      const lineas = recetaRellenoLineas.filter(l => l.insumoId && Number(l.cantidad) > 0).map(l => ({ insumoId: l.insumoId, cantidad: Number(l.cantidad) }));
      const r = await apiRequest(`/recetas/relleno/${recetaRellenoId}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lineas, rendimiento: Number(rendimientoEdit) || 1 }) });
      if (!r.ok) { const d = await r.json().catch(() => ({})); setRecetaRellenoMsg((d as any).message ?? 'Error al guardar.'); return; }
      setRecetaRellenoMsg('Receta guardada.');
    } catch { setRecetaRellenoMsg('Error al guardar.'); }
    finally { setBusy(false); }
  }

  async function createInsumo(e: FormEvent) {
    e.preventDefault(); setBusy(true);
    try {
      const r = await apiRequest('/insumos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nombre: newForm.nombre, unidad: newForm.unidad, stockMinimo: Number(newForm.stockMinimo) || 0, esRelleno: newForm.esRelleno, unidadCompra: newForm.unidadCompra, cantPorUnidad: Number(newForm.cantPorUnidad) || 0 }) });
      if (!r.ok) throw new Error();
      setShowNew(false); setNewForm({ nombre: '', unidad: 'g', stockMinimo: '', esRelleno: false, unidadCompra: '', cantPorUnidad: '' }); await load();
    } catch { setError('No se pudo crear el insumo.'); }
    finally { setBusy(false); }
  }

  async function saveEdit(e: FormEvent) {
    e.preventDefault(); if (!editId) return; setBusy(true);
    try {
      const r = await apiRequest(`/insumos/${editId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nombre: editForm.nombre, unidad: editForm.unidad, stockMinimo: Number(editForm.stockMinimo) || 0, unidadCompra: editForm.unidadCompra, cantPorUnidad: Number(editForm.cantPorUnidad) || 0 }) });
      if (!r.ok) throw new Error();
      setEditId(null); await load();
    } catch { setError('No se pudo actualizar el insumo.'); }
    finally { setBusy(false); }
  }

  async function deleteInsumo(id: string) {
    if (!confirm('¿Eliminar este insumo?')) return; setBusy(true);
    try {
      const r = await apiRequest(`/insumos/${id}`, { method: 'DELETE' });
      if (!r.ok) { const d = await r.json().catch(() => ({})); setError((d as any).message ?? 'No se puede eliminar.'); }
      else { await load(); }
    } catch { setError('Error al eliminar.'); }
    finally { setBusy(false); }
  }

  async function registrarCompra(e: FormEvent) {
    e.preventDefault(); if (!compraInsumoId) return; setBusy(true);
    try {
      const ins = insumos.find(i => i.id === compraInsumoId);
      const usaFormato = (ins?.cantPorUnidad ?? 0) > 0;
      const cantidad = usaFormato
        ? Number(compraForm.numPaquetes) * (ins?.cantPorUnidad ?? 1)
        : Number(compraForm.cantidad);
      const r = await apiRequest('/compras', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ insumoId: compraInsumoId, cantidad, precioTotal: Number(compraForm.precioTotal), proveedor: compraForm.proveedor, fecha: compraForm.fecha || undefined }) });
      if (!r.ok) throw new Error();
      setCompraForm({ cantidad: '', numPaquetes: '', precioTotal: '', proveedor: '', fecha: '' }); await load();
    } catch { setError('No se pudo registrar la compra.'); }
    finally { setBusy(false); }
  }

  const baseInsumos = insumos.filter(i => !i.esRelleno);
  const rellenos = insumos.filter(i => i.esRelleno);
  const bajos = insumos.filter(i => i.stockBajo);
  const fmt = (n: number) => new Intl.NumberFormat('es-CL').format(n);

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
        <p className="eyebrow">INVENTARIO</p>
        <h2>Insumos &<br /><em>Compras</em></h2>
        {bajos.length > 0 && <p className="error" style={{ marginTop: 10 }}>⚠ Stock bajo: {bajos.map(i => i.nombre).join(', ')}</p>}
        <div style={{ marginTop: '12px', display: 'flex', alignItems: 'center', gap: '12px' }}>
          <button type="button" className="secondary" disabled={busy} onClick={async () => {
            setSyncMsg(''); setBusy(true);
            try {
              const r = await apiRequest('/productos/sync', { method: 'POST' });
              const d = await r.json().catch(() => ({}));
              setSyncMsg((d as any).message ?? 'Sincronizado.');
            } catch { setSyncMsg('Error al sincronizar.'); }
            finally { setBusy(false); }
          }}>Sincronizar productos</button>
          {syncMsg && <span style={{ fontSize: '13px', color: '#8b7d71' }}>{syncMsg}</span>}
        </div>
      </section>

      {error && <p className="error">{error}</p>}

      <div className="filters" style={{ marginBottom: 20 }}>
        <button className={tab === 'stock' ? 'active' : ''} onClick={() => setTab('stock')}>Stock</button>
        <button className={tab === 'compras' ? 'active' : ''} onClick={() => setTab('compras')}>Registrar compra</button>
        <button className={tab === 'recetas' ? 'active' : ''} onClick={() => setTab('recetas')}>Recetas</button>
      </div>

      {tab === 'stock' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 14 }}>
            <button className="secondary" onClick={() => setShowNew(!showNew)}>{showNew ? 'Cancelar' : '+ Nuevo insumo'}</button>
          </div>
          {showNew && (
            <form className="card form" style={{ marginBottom: 20 }} onSubmit={createInsumo}>
              <h3>Nuevo insumo</h3>
              <label>Nombre<input value={newForm.nombre} onChange={e => setNewForm(f => ({ ...f, nombre: e.target.value }))} required maxLength={200} /></label>
              <div className="row">
                <label>Unidad de stock<input value={newForm.unidad} onChange={e => setNewForm(f => ({ ...f, unidad: e.target.value }))} required maxLength={20} placeholder="g, ml, u…" /></label>
                <label>Stock mínimo<input type="number" min="0" step="any" value={newForm.stockMinimo} onChange={e => setNewForm(f => ({ ...f, stockMinimo: e.target.value }))} /></label>
              </div>
              <p className="eyebrow" style={{ marginTop: 12 }}>FORMATO DE COMPRA (opcional)</p>
              <div className="row">
                <label>Unidad de compra<input value={newForm.unidadCompra} onChange={e => setNewForm(f => ({ ...f, unidadCompra: e.target.value }))} maxLength={50} placeholder="paquete, bolsa, caja…" /></label>
                <label>{newForm.unidad || 'stock'} por unidad<input type="number" min="0" step="any" value={newForm.cantPorUnidad} onChange={e => setNewForm(f => ({ ...f, cantPorUnidad: e.target.value }))} placeholder="ej. 500" /></label>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                <input type="checkbox" checked={newForm.esRelleno} onChange={e => setNewForm(f => ({ ...f, esRelleno: e.target.checked }))} />
                Es relleno (se fabrica internamente)
              </label>
              <button className="primary" disabled={busy}>Crear</button>
            </form>
          )}
          {rellenos.length > 0 && <p className="eyebrow" style={{ margin: '8px 0 6px' }}>RELLENOS</p>}
          {rellenos.map(ins => (
            <article key={ins.id} className="task" style={{ alignItems: 'center' }}>
              {editId === ins.id ? (
                <form style={{ flex: 1, display: 'flex', flexWrap: 'wrap', gap: 8 }} onSubmit={saveEdit}>
                  <input style={{ flex: '1 1 140px', padding: '7px 10px', border: '1px solid #e9dfd6', borderRadius: 7, font: '13px DM Sans,sans-serif' }} value={editForm.nombre} onChange={e => setEditForm(f => ({ ...f, nombre: e.target.value }))} required />
                  <input style={{ width: 60, padding: '7px 10px', border: '1px solid #e9dfd6', borderRadius: 7, font: '13px DM Sans,sans-serif' }} value={editForm.unidad} onChange={e => setEditForm(f => ({ ...f, unidad: e.target.value }))} />
                  <input type="number" style={{ width: 90, padding: '7px 10px', border: '1px solid #e9dfd6', borderRadius: 7, font: '13px DM Sans,sans-serif' }} placeholder="Mín" value={editForm.stockMinimo} onChange={e => setEditForm(f => ({ ...f, stockMinimo: e.target.value }))} />
                  <button className="secondary" type="submit" disabled={busy}>Guardar</button>
                  <button className="text-button" type="button" onClick={() => setEditId(null)}>Cancelar</button>
                </form>
              ) : (
                <>
                  <div className="task-copy" style={{ flex: 1 }}>
                    <b>{ins.nombre} <span style={{ fontSize: 11, background: '#f3e9e0', color: '#a75940', borderRadius: 4, padding: '1px 6px' }}>Relleno</span></b>
                    <div className="chips">
                      <span className={ins.stockBajo ? 'urgent' : ''}>{fmt(ins.stockActual)} {ins.unidad} {ins.stockBajo ? '⚠ bajo' : ''}</span>
                      <span>Mín: {fmt(ins.stockMinimo)} {ins.unidad}</span>
                      <span>Costo: ${fmt(ins.costoUnitario)}/{ins.unidad}</span>
                    </div>
                  </div>
                  <button className="secondary" style={{ marginRight: 6 }} onClick={() => { setEditId(ins.id); setEditForm({ nombre: ins.nombre, unidad: ins.unidad, stockMinimo: String(ins.stockMinimo), unidadCompra: ins.unidadCompra, cantPorUnidad: ins.cantPorUnidad > 0 ? String(ins.cantPorUnidad) : '' }); }}>Editar</button>
                  <button className="delete" onClick={() => void deleteInsumo(ins.id)}>×</button>
                </>
              )}
            </article>
          ))}
          {rellenos.length > 0 && <p className="eyebrow" style={{ margin: '16px 0 6px' }}>INSUMOS BASE</p>}
          {baseInsumos.length === 0 && rellenos.length === 0 && !error && <div className="empty"><span>📦</span><b>Sin insumos</b><p>Agrega un insumo para empezar.</p></div>}
          {baseInsumos.map(ins => (
            <article key={ins.id} className="task" style={{ alignItems: 'center' }}>
              {editId === ins.id ? (
                <form className="card form" style={{ flex: 1, margin: 0 }} onSubmit={saveEdit}>
                  <div className="row">
                    <label>Nombre<input value={editForm.nombre} onChange={e => setEditForm(f => ({ ...f, nombre: e.target.value }))} required /></label>
                    <label>Unidad<input value={editForm.unidad} onChange={e => setEditForm(f => ({ ...f, unidad: e.target.value }))} required /></label>
                    <label>Stock mín.<input type="number" min="0" step="any" value={editForm.stockMinimo} onChange={e => setEditForm(f => ({ ...f, stockMinimo: e.target.value }))} /></label>
                  </div>
                  <p className="eyebrow" style={{ marginTop: 10 }}>FORMATO DE COMPRA</p>
                  <div className="row">
                    <label>Unidad de compra<input value={editForm.unidadCompra} onChange={e => setEditForm(f => ({ ...f, unidadCompra: e.target.value }))} placeholder="paquete, bolsa…" maxLength={50} /></label>
                    <label>{editForm.unidad || 'stock'} por unidad<input type="number" min="0" step="any" value={editForm.cantPorUnidad} onChange={e => setEditForm(f => ({ ...f, cantPorUnidad: e.target.value }))} placeholder="ej. 500" /></label>
                  </div>
                  <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                    <button className="secondary" type="submit" disabled={busy}>Guardar</button>
                    <button className="text-button" type="button" onClick={() => setEditId(null)}>Cancelar</button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="task-copy" style={{ flex: 1 }}>
                    <b>{ins.nombre}</b>
                    <div className="chips">
                      <span className={ins.stockBajo ? 'urgent' : ''}>{fmt(ins.stockActual)} {ins.unidad} {ins.stockBajo ? '⚠ bajo' : ''}</span>
                      <span>Mín: {fmt(ins.stockMinimo)} {ins.unidad}</span>
                      <span>Costo: ${fmt(ins.costoUnitario)}/{ins.unidad}</span>
                      {ins.cantPorUnidad > 0 && <span>{fmt(ins.cantPorUnidad)}{ins.unidad}/{ins.unidadCompra || 'unidad'}</span>}
                    </div>
                  </div>
                  <button className="secondary" style={{ marginRight: 6 }} onClick={() => { setEditId(ins.id); setEditForm({ nombre: ins.nombre, unidad: ins.unidad, stockMinimo: String(ins.stockMinimo), unidadCompra: ins.unidadCompra, cantPorUnidad: ins.cantPorUnidad > 0 ? String(ins.cantPorUnidad) : '' }); }}>Editar</button>
                  <button className="delete" onClick={() => void deleteInsumo(ins.id)}>×</button>
                </>
              )}
            </article>
          ))}
        </div>
      )}

      {tab === 'compras' && (
        <div className="layout" style={{ gridTemplateColumns: '340px 1fr' }}>
          <form className="card form" onSubmit={registrarCompra}>
            <h3>Registrar compra</h3>
            <label>Insumo
              <select value={compraInsumoId} onChange={e => { setCompraInsumoId(e.target.value); setCompraForm(f => ({ ...f, cantidad: '', numPaquetes: '' })); }} required>
                <option value="">Selecciona…</option>
                {insumos.map(i => <option key={i.id} value={i.id}>{i.nombre} ({i.unidad})</option>)}
              </select>
            </label>
            {(() => {
              const ins = insumos.find(i => i.id === compraInsumoId);
              const usaFormato = (ins?.cantPorUnidad ?? 0) > 0;
              return usaFormato ? (
                <div>
                  <label>
                    Nº de {ins?.unidadCompra || 'unidades'}
                    <input type="number" min="1" step="1" value={compraForm.numPaquetes} onChange={e => setCompraForm(f => ({ ...f, numPaquetes: e.target.value }))} required />
                  </label>
                  {compraForm.numPaquetes && <p style={{ fontSize: 12, color: '#a75940', margin: '2px 0 8px' }}>= {fmt(Number(compraForm.numPaquetes) * (ins?.cantPorUnidad ?? 1))} {ins?.unidad}</p>}
                </div>
              ) : (
                <label>Cantidad ({ins?.unidad ?? 'unidades'})<input type="number" min="0.001" step="any" value={compraForm.cantidad} onChange={e => setCompraForm(f => ({ ...f, cantidad: e.target.value }))} required /></label>
              );
            })()}
            <label>Precio total ($)<input type="number" min="1" step="1" value={compraForm.precioTotal} onChange={e => setCompraForm(f => ({ ...f, precioTotal: e.target.value }))} required /></label>
            <label>Proveedor<input value={compraForm.proveedor} onChange={e => setCompraForm(f => ({ ...f, proveedor: e.target.value }))} maxLength={200} /></label>
            <label>Fecha<input type="date" value={compraForm.fecha} onChange={e => setCompraForm(f => ({ ...f, fecha: e.target.value }))} /></label>
            <button className="primary" disabled={busy || !compraInsumoId}>Registrar compra <span>＋</span></button>
          </form>

          <section className="list">
            <div className="list-head"><div><p className="eyebrow">HISTORIAL</p><h3>Compras recientes</h3></div></div>
            {compras.length === 0 && <div className="empty"><span>🛒</span><b>Sin compras</b><p>Registra tu primera compra de insumos.</p></div>}
            {compras.map(c => {
              const ins = insumos.find(i => i.id === c.insumoId);
              return (
                <article key={c.id} className="task">
                  <div className="task-copy">
                    <b>{ins?.nombre ?? c.insumoId}</b>
                    <div className="chips">
                      <span>{fmt(c.cantidad)} {ins?.unidad ?? ''}</span>
                      <span>${fmt(c.precioTotal)}</span>
                      {c.proveedor && <span>{c.proveedor}</span>}
                      <span>{new Date(c.fecha).toLocaleDateString('es-CL', { timeZone: 'UTC' })}</span>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        </div>
      )}

      {tab === 'recetas' && (
        <div className="layout" style={{ gridTemplateColumns: '400px 1fr' }}>
          <div>
          <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
            <button type="button" className={recetaTipo === 'producto' ? 'active' : 'secondary'} style={{ flex: 1 }} onClick={() => setRecetaTipo('producto')}>Para producto</button>
            <button type="button" className={recetaTipo === 'relleno' ? 'active' : 'secondary'} style={{ flex: 1 }} onClick={() => setRecetaTipo('relleno')}>Para relleno</button>
          </div>
          {recetaTipo === 'relleno' && (
            <form className="card form" style={{ marginBottom: 16 }} onSubmit={saveRecetaRelleno}>
              <h3>Receta de relleno</h3>
              <label>Relleno
                <select value={recetaRellenoId} onChange={e => { setRecetaRellenoId(e.target.value); setRecetaRellenoMsg(''); void loadRecetaRelleno(e.target.value); }} required>
                  <option value="">Selecciona…</option>
                  {rellenos.map(r => <option key={r.id} value={r.id}>{r.nombre} ({r.unidad})</option>)}
                </select>
              </label>
              {recetaRellenoId && (
                <>
                  <label style={{ marginTop: 12 }}>
                    Rinde (unidades por tanda)
                    <input type="number" min="0.001" step="any" value={rendimientoEdit} onChange={e => setRendimientoEdit(e.target.value)} required />
                  </label>
                  <p className="eyebrow" style={{ marginTop: 16 }}>INGREDIENTES DE UNA TANDA</p>
                  {recetaRellenoLineas.map((linea, i) => (
                    <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}>
                      <select style={{ flex: 1, padding: '7px 10px', border: '1px solid #e9dfd6', borderRadius: 7, font: '13px DM Sans,sans-serif' }}
                        value={linea.insumoId}
                        onChange={e => setRecetaRellenoLineas(ls => ls.map((l, j) => j === i ? { ...l, insumoId: e.target.value } : l))}
                        required>
                        <option value="">Insumo…</option>
                        {baseInsumos.map(ins => <option key={ins.id} value={ins.id}>{ins.nombre} ({ins.unidad})</option>)}
                      </select>
                      <input type="number" min="0.001" step="any" placeholder="Cant."
                        style={{ width: 80, padding: '7px 10px', border: '1px solid #e9dfd6', borderRadius: 7, font: '13px DM Sans,sans-serif' }}
                        value={linea.cantidad}
                        onChange={e => setRecetaRellenoLineas(ls => ls.map((l, j) => j === i ? { ...l, cantidad: e.target.value } : l))}
                        required />
                      <button type="button" className="delete" onClick={() => setRecetaRellenoLineas(ls => ls.filter((_, j) => j !== i))}>×</button>
                    </div>
                  ))}
                  <button type="button" className="secondary" style={{ marginBottom: 12 }}
                    onClick={() => setRecetaRellenoLineas(ls => [...ls, { insumoId: '', cantidad: '' }])}>
                    + Agregar ingrediente
                  </button>
                  <button className="primary" disabled={busy || recetaRellenoLineas.length === 0}>Guardar receta</button>
                  {recetaRellenoMsg && <p style={{ marginTop: 8, fontSize: 13, color: recetaRellenoMsg.startsWith('Error') ? '#c0392b' : '#5a8a5a' }}>{recetaRellenoMsg}</p>}
                </>
              )}
              {rellenos.length === 0 && <p style={{ fontSize: 12, color: '#85796d' }}>No hay rellenos. Créalos primero en la pestaña Stock.</p>}
            </form>
          )}
          {recetaTipo === 'producto' && (
          <form className="card form" onSubmit={saveReceta}>
            <h3>Editar receta</h3>
            <label>Producto
              <select value={recetaProductoId} onChange={e => { setRecetaProductoId(e.target.value); setRecetaMsg(''); void loadReceta(e.target.value); }} required>
                <option value="">Selecciona…</option>
                {productos.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
              </select>
            </label>

            {recetaProductoId && (
              <>
                <label style={{ marginTop: 12 }}>
                  Rinde (unidades por tanda)
                  <input type="number" min="0.001" step="any" value={rendimientoProductoEdit} onChange={e => setRendimientoProductoEdit(e.target.value)} required />
                </label>
                <p className="eyebrow" style={{ marginTop: 16 }}>INGREDIENTES DE UNA TANDA</p>
                {recetaLineas.map((linea, i) => (
                  <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}>
                    <select style={{ flex: 1, padding: '7px 10px', border: '1px solid #e9dfd6', borderRadius: 7, font: '13px DM Sans,sans-serif' }}
                      value={linea.insumoId}
                      onChange={e => setRecetaLineas(ls => ls.map((l, j) => j === i ? { ...l, insumoId: e.target.value } : l))}
                      required>
                      <option value="">Insumo…</option>
                      {insumos.map(ins => <option key={ins.id} value={ins.id}>{ins.nombre} ({ins.unidad})</option>)}
                    </select>
                    <input type="number" min="0.001" step="any" placeholder="Cant."
                      style={{ width: 80, padding: '7px 10px', border: '1px solid #e9dfd6', borderRadius: 7, font: '13px DM Sans,sans-serif' }}
                      value={linea.cantidad}
                      onChange={e => setRecetaLineas(ls => ls.map((l, j) => j === i ? { ...l, cantidad: e.target.value } : l))}
                      required />
                    <button type="button" className="delete" onClick={() => setRecetaLineas(ls => ls.filter((_, j) => j !== i))}>×</button>
                  </div>
                ))}
                <button type="button" className="secondary" style={{ marginBottom: 12 }}
                  onClick={() => setRecetaLineas(ls => [...ls, { insumoId: '', cantidad: '' }])}>
                  + Agregar ingrediente
                </button>
                <button className="primary" disabled={busy || recetaLineas.length === 0}>Guardar receta</button>
                {recetaMsg && <p style={{ marginTop: 8, fontSize: 13, color: recetaMsg.startsWith('Error') ? '#c0392b' : '#5a8a5a' }}>{recetaMsg}</p>}
              </>
            )}
          </form>
          )}
          </div>

          <section className="list">
            <div className="list-head"><div><p className="eyebrow">REFERENCIA</p><h3>Insumos disponibles</h3></div></div>
            {insumos.map(ins => (
              <article key={ins.id} className="task">
                <div className="task-copy">
                  <b>{ins.nombre} {ins.esRelleno && <span style={{ fontSize: 11, background: '#f3e9e0', color: '#a75940', borderRadius: 4, padding: '1px 6px' }}>Relleno</span>}</b>
                  <div className="chips">
                    <span>{ins.unidad}</span>
                    <span>${fmt(ins.costoUnitario)}/{ins.unidad}</span>
                    <span className={ins.stockBajo ? 'urgent' : ''}>{fmt(ins.stockActual)} en stock</span>
                  </div>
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
