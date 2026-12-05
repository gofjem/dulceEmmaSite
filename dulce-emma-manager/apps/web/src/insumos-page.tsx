import { FormEvent, useEffect, useState } from 'react';
import { apiRequest } from './notifications';
import { ModuleNav } from './tasks-page';
import type { ModuleId } from './main';

type Insumo = { id: string; nombre: string; unidad: string; stockActual: number; stockMinimo: number; costoUnitario: number; stockBajo: boolean };
type Compra = { id: string; insumoId: string; cantidad: number; precioTotal: number; proveedor: string; fecha: string };
type User = { displayName: string };

export function InsumosPage({ user, onLogout, currentModule, onModuleChange }: { user: User; onLogout: () => void; currentModule: ModuleId; onModuleChange: (m: ModuleId) => void }) {
  const [insumos, setInsumos] = useState<Insumo[]>([]);
  const [compras, setCompras] = useState<Compra[]>([]);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<'stock' | 'compras'>('stock');
  const [editId, setEditId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ nombre: '', unidad: 'g', stockMinimo: '' });
  const [compraInsumoId, setCompraInsumoId] = useState('');
  const [compraForm, setCompraForm] = useState({ cantidad: '', precioTotal: '', proveedor: '', fecha: '' });
  const [busy, setBusy] = useState(false);
  const [syncMsg, setSyncMsg] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [newForm, setNewForm] = useState({ nombre: '', unidad: 'g', stockMinimo: '' });

  async function load() {
    try {
      const [ri, rc] = await Promise.all([apiRequest('/insumos'), apiRequest('/compras')]);
      if (!ri.ok || !rc.ok) throw new Error();
      setInsumos(await ri.json());
      setCompras(await rc.json());
      setError('');
    } catch { setError('No se pudo cargar insumos. Verifica que el servidor esté activo.'); }
  }
  useEffect(() => { void load(); }, []);

  async function createInsumo(e: FormEvent) {
    e.preventDefault(); setBusy(true);
    try {
      const r = await apiRequest('/insumos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nombre: newForm.nombre, unidad: newForm.unidad, stockMinimo: Number(newForm.stockMinimo) || 0 }) });
      if (!r.ok) throw new Error();
      setShowNew(false); setNewForm({ nombre: '', unidad: 'g', stockMinimo: '' }); await load();
    } catch { setError('No se pudo crear el insumo.'); }
    finally { setBusy(false); }
  }

  async function saveEdit(e: FormEvent) {
    e.preventDefault(); if (!editId) return; setBusy(true);
    try {
      const r = await apiRequest(`/insumos/${editId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nombre: editForm.nombre, unidad: editForm.unidad, stockMinimo: Number(editForm.stockMinimo) || 0 }) });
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
      const r = await apiRequest('/compras', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ insumoId: compraInsumoId, cantidad: Number(compraForm.cantidad), precioTotal: Number(compraForm.precioTotal), proveedor: compraForm.proveedor, fecha: compraForm.fecha || undefined }) });
      if (!r.ok) throw new Error();
      setCompraForm({ cantidad: '', precioTotal: '', proveedor: '', fecha: '' }); await load();
    } catch { setError('No se pudo registrar la compra.'); }
    finally { setBusy(false); }
  }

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
                <label>Unidad<input value={newForm.unidad} onChange={e => setNewForm(f => ({ ...f, unidad: e.target.value }))} required maxLength={20} /></label>
                <label>Stock mínimo<input type="number" min="0" step="any" value={newForm.stockMinimo} onChange={e => setNewForm(f => ({ ...f, stockMinimo: e.target.value }))} /></label>
              </div>
              <button className="primary" disabled={busy}>Crear</button>
            </form>
          )}
          {insumos.length === 0 && !error && <div className="empty"><span>📦</span><b>Sin insumos</b><p>Agrega un insumo para empezar.</p></div>}
          {insumos.map(ins => (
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
                    <b>{ins.nombre}</b>
                    <div className="chips">
                      <span className={ins.stockBajo ? 'urgent' : ''}>{fmt(ins.stockActual)} {ins.unidad} {ins.stockBajo ? '⚠ bajo' : ''}</span>
                      <span>Mín: {fmt(ins.stockMinimo)} {ins.unidad}</span>
                      <span>Costo: ${fmt(ins.costoUnitario)}/{ins.unidad}</span>
                    </div>
                  </div>
                  <button className="secondary" style={{ marginRight: 6 }} onClick={() => { setEditId(ins.id); setEditForm({ nombre: ins.nombre, unidad: ins.unidad, stockMinimo: String(ins.stockMinimo) }); }}>Editar</button>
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
              <select value={compraInsumoId} onChange={e => setCompraInsumoId(e.target.value)} required>
                <option value="">Selecciona…</option>
                {insumos.map(i => <option key={i.id} value={i.id}>{i.nombre} ({i.unidad})</option>)}
              </select>
            </label>
            <div className="row">
              <label>Cantidad<input type="number" min="0.001" step="any" value={compraForm.cantidad} onChange={e => setCompraForm(f => ({ ...f, cantidad: e.target.value }))} required /></label>
              <label>Precio total ($)<input type="number" min="1" step="1" value={compraForm.precioTotal} onChange={e => setCompraForm(f => ({ ...f, precioTotal: e.target.value }))} required /></label>
            </div>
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

      <footer>Dulce Emma Manager <span>·</span> Tu espacio de trabajo compartido</footer>
    </main>
  );
}
