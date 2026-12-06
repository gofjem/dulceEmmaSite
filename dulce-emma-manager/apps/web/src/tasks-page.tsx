import { FormEvent, useEffect, useState } from 'react';
import { apiRequest, createPushClient } from './notifications';
import type { ModuleId } from './main';

type Task = { id: string; title: string; description: string; assignee: 'YOU'|'WIFE'; priority: 'LOW'|'NORMAL'|'HIGH'; status: 'TODO'|'DONE'; dueDate: string|null };
type User = { displayName: string; assignee: 'YOU'|'WIFE' };
const label = (value: string) => ({YOU:'Tú',WIFE:'Tu esposa',LOW:'Baja',NORMAL:'Normal',HIGH:'Alta'}[value] ?? value);
const push = createPushClient(apiRequest);

export function ModuleNav({ currentModule, onModuleChange }: { currentModule: ModuleId; onModuleChange: (m: ModuleId) => void }) {
  const modules: { id: ModuleId; label: string }[] = [
    { id: 'tasks',      label: 'Tareas' },
    { id: 'insumos',    label: 'Insumos' },
    { id: 'produccion', label: 'Producción' },
    { id: 'ventas',     label: 'Ventas' },
  ];
  return (
    <nav className="module-nav">
      {modules.map(m => (
        <button key={m.id} className={currentModule === m.id ? 'active' : ''} onClick={() => onModuleChange(m.id)}>
          {m.label}
        </button>
      ))}
    </nav>
  );
}

export function TasksPage({ user, onLogout, currentModule, onModuleChange }: { user: User; onLogout: () => void; currentModule: ModuleId; onModuleChange: (m: ModuleId) => void }) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [filter, setFilter] = useState<'ALL'|'TODO'|'DONE'>('ALL');
  const [error, setError] = useState('');
  const [pushMessage, setPushMessage] = useState('');
  const [devices, setDevices] = useState(0);
  const [configured, setConfigured] = useState(false);
  const [busy, setBusy] = useState(false);
  async function refresh() {
    try { const response = await apiRequest('/tasks'); if (!response.ok) throw new Error(); setTasks(await response.json()); setError(''); }
    catch { setError('No se pudo conectar con la API. Comprueba que la base de datos y el servidor estén iniciados.'); }
  }
  async function refreshPush() {
    try {
      const response = await apiRequest('/reminders/status');
      if (response.ok) { const status = await response.json(); setDevices(status.deviceCount); setConfigured(status.configured); }
    } catch { /* El tablero puede seguir usándose aunque el resumen de avisos no cargue. */ }
  }
  useEffect(() => { void refresh(); void refreshPush(); }, []);
  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const formElement = event.currentTarget; const form = new FormData(formElement);
    try {
      const response = await apiRequest('/tasks', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({title:form.get('title'),description:form.get('description'),assignee:form.get('assignee'),priority:form.get('priority'),dueDate:form.get('dueDate') || undefined}) });
      if (!response.ok) throw new Error(); formElement.reset(); await refresh();
    } catch { setError('No se pudo guardar la tarea. Revisa que la API y PostgreSQL estén activos.'); }
  }
  async function patch(task: Task) { await apiRequest(`/tasks/${task.id}`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({status:task.status==='DONE'?'TODO':'DONE'})}); await refresh(); }
  async function remove(task: Task) { await apiRequest(`/tasks/${task.id}`,{method:'DELETE'}); await refresh(); }
  async function enablePush() {
    setBusy(true); setPushMessage('');
    try { await push.enable(); setPushMessage('Avisos activados en este dispositivo.'); await refreshPush(); }
    catch (reason) { setPushMessage(reason instanceof Error ? reason.message : 'No se pudieron activar los avisos.'); }
    finally { setBusy(false); }
  }
  async function disablePush() {
    setBusy(true); setPushMessage('');
    try { await push.disable(); setPushMessage('Avisos desactivados en este dispositivo.'); await refreshPush(); }
    catch (reason) { setPushMessage(reason instanceof Error ? reason.message : 'No se pudieron desactivar los avisos.'); }
    finally { setBusy(false); }
  }
  const shown = tasks.filter(task => filter==='ALL' || task.status===filter);
  return <main className="shell"><header><div className="brand"><span className="mark">DE</span><div><small>DULCE EMMA</small><h1>Manager</h1></div></div><div className="header-actions"><ModuleNav currentModule={currentModule} onModuleChange={onModuleChange}/><span className="welcome">{user.displayName}</span><button className="text-button" onClick={onLogout}>Salir</button></div></header>
    <section className="intro"><p className="eyebrow">UN NEGOCIO, TODO EN ORDEN</p><h2>Lo que hay que hacer,<br/><em>sin que se nos pase.</em></h2><p>Organiza las tareas del día entre los dos.</p></section>
    <section className="push-card"><div><b>Recordatorios en este dispositivo</b><p>{configured ? `${devices} dispositivo(s) con avisos activados para tu cuenta.` : 'El servidor aún no tiene habilitadas las notificaciones.'}</p>{pushMessage&&<small className={pushMessage.includes('no se')||pushMessage.includes('Falta')?'push-error':''}>{pushMessage}</small>}</div><button className="secondary" disabled={busy||!configured} onClick={()=>void enablePush()}>{busy?'Un momento…':'Activar avisos'}</button>{devices>0&&<button className="text-button" disabled={busy} onClick={()=>void disablePush()}>Desactivar</button>}</section>
    <section className="layout"><form className="card form" onSubmit={add}><h3>Nueva tarea</h3><label>Tarea<input name="title" maxLength={160} placeholder="Ej. Preparar pedidos del sábado" required/></label><label>Detalle<textarea name="description" maxLength={2000} placeholder="Añade una nota (opcional)" rows={3}/></label><div className="row"><label>Responsable<select name="assignee"><option value="YOU">Tú</option><option value="WIFE">Tu esposa</option></select></label><label>Prioridad<select name="priority"><option value="NORMAL">Normal</option><option value="HIGH">Alta</option><option value="LOW">Baja</option></select></label></div><label>Fecha límite<input name="dueDate" type="date"/></label><button className="primary">Agregar tarea <span>＋</span></button></form>
    <section className="list"><div className="list-head"><div><p className="eyebrow">TU TABLERO</p><h3>Por hacer <span>{tasks.filter(t=>t.status==='TODO').length}</span></h3></div><div className="filters">{(['ALL','TODO','DONE'] as const).map((f)=><button key={f} className={filter===f?'active':''} onClick={()=>setFilter(f)}>{f==='ALL'?'Todas':f==='TODO'?'Pendientes':'Hechas'}</button>)}</div></div>
      {error&&<p className="error">{error}</p>}{shown.length===0&&!error&&<div className="empty"><span>✳</span><b>Todo despejado por aquí</b><p>Agrega una tarea para empezar.</p></div>}
      {shown.map(task=><article className={`task ${task.status==='DONE'?'done':''}`} key={task.id}><button aria-label="Cambiar estado" className="check" onClick={()=>void patch(task)}>{task.status==='DONE'?'✓':''}</button><div className="task-copy"><b>{task.title}</b>{task.description&&<p>{task.description}</p>}<div className="chips"><span>{label(task.assignee)}</span><span className={task.priority==='HIGH'?'urgent':''}>{label(task.priority)}</span>{task.dueDate&&<span>{new Date(task.dueDate).toLocaleDateString('es-CL',{timeZone:'UTC'})}</span>}</div></div><button className="delete" aria-label="Eliminar tarea" onClick={()=>void remove(task)}>×</button></article>)}
    </section></section><footer>Dulce Emma Manager <span>·</span> Tu espacio de trabajo compartido</footer></main>;
}
