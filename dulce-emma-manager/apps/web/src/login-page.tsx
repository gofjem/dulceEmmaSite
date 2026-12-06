import { FormEvent, useState } from 'react';
import { apiRequest, tokenStore } from './notifications';

export function LoginPage({ onLogin }: { onLogin: () => void }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true); setError('');
    try {
      const response = await apiRequest('/auth/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: form.get('username'), password: form.get('password') }),
      });
      if (!response.ok) throw new Error(response.status === 401 ? 'Usuario o contraseña incorrectos.' : 'No se pudo iniciar sesión. Revisa que la API esté activa.');
      const { token } = await response.json() as { token: string };
      tokenStore.set(token);
      onLogin();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No se pudo iniciar sesión.');
    } finally { setBusy(false); }
  }
  return <main className="login-shell"><div className="login-card"><div className="brand"><span className="mark">DE</span><div><small>DULCE EMMA</small><h1>Manager</h1></div></div><p className="eyebrow">ESPACIO PRIVADO</p><h2>Bienvenidos de vuelta</h2><p>Inicia sesión para ver el tablero compartido.</p><form onSubmit={login}><label>Usuario<input name="username" autoComplete="username" required/></label><label>Contraseña<input name="password" type="password" autoComplete="current-password" required/></label><button className="primary" disabled={busy}>{busy ? 'Ingresando…' : 'Iniciar sesión'}</button>{error&&<p className="error">{error}</p>}</form></div></main>;
}
