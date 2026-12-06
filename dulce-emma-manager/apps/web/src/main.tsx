import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { apiRequest, tokenStore } from './notifications';
import { LoginPage } from './login-page';
import { TasksPage } from './tasks-page';
import { InsumosPage } from './insumos-page';
import { ProduccionPage } from './produccion-page';
import { VentasPage } from './ventas-page';
import './style.css';

type User = { id: string; username: string; displayName: string; assignee: 'YOU'|'WIFE' };
export type ModuleId = 'tasks' | 'insumos' | 'produccion' | 'ventas';

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [checked, setChecked] = useState(false);
  const [currentModule, setCurrentModule] = useState<ModuleId>('tasks');
  useEffect(() => {
    void apiRequest('/auth/me').then(async (response) => {
      if (response.ok) setUser((await response.json()).user as User);
      else tokenStore.clear();
    }).catch(() => undefined).finally(() => setChecked(true));
  }, []);
  function logout() {
    tokenStore.clear();
    setUser(null);
    void apiRequest('/auth/logout', { method: 'POST' }).catch(() => undefined);
  }
  if (!checked) return <main className="login-shell"><p>Cargando Dulce Emma Manager…</p></main>;
  if (!user) return <LoginPage onLogin={() => { void apiRequest('/auth/me').then(async (r) => { if (r.ok) setUser((await r.json()).user as User); }); }}/>;
  const pageProps = { user, onLogout: () => void logout(), currentModule, onModuleChange: setCurrentModule };
  return (
    <>
      {currentModule === 'tasks'     && <TasksPage     {...pageProps} />}
      {currentModule === 'insumos'   && <InsumosPage   {...pageProps} />}
      {currentModule === 'produccion'&& <ProduccionPage {...pageProps} />}
      {currentModule === 'ventas'    && <VentasPage    {...pageProps} />}
    </>
  );
}

createRoot(document.getElementById('root')!).render(<App/>);
