export type PushSubscriptionJson = {
  endpoint?: string;
  keys?: { p256dh?: string; auth?: string };
};
type SubscriptionLike = { endpoint: string; toJSON(): PushSubscriptionJson; unsubscribe(): Promise<boolean> };
type BrowserPlatform = {
  supported?: boolean;
  permission(): NotificationPermission | string;
  requestPermission(): Promise<NotificationPermission | string>;
  register(script: string): Promise<{ pushManager: {
    getSubscription(): Promise<SubscriptionLike | null>;
    subscribe(options: { userVisibleOnly: boolean; applicationServerKey: Uint8Array<ArrayBuffer> }): Promise<SubscriptionLike>;
  } }>;
};
type ApiFetch = (input: string, init?: RequestInit) => Promise<Response>;

const API_URL = (import.meta as ImportMeta & { env?: { VITE_API_URL?: string } }).env?.VITE_API_URL ?? 'http://localhost:3000';
const endpoint = `${API_URL}/reminders`;

function decodeKey(value: string) {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
  return Uint8Array.from(atob(padded), (char) => char.charCodeAt(0)) as Uint8Array<ArrayBuffer>;
}

const defaultBrowser: BrowserPlatform = {
  supported: typeof window !== 'undefined' && 'serviceWorker' in navigator && 'Notification' in window,
  permission: () => Notification.permission,
  requestPermission: () => Notification.requestPermission(),
  register: (script) => navigator.serviceWorker.register(script),
};

export function createPushClient(api: ApiFetch = fetch, browser: BrowserPlatform = defaultBrowser) {
  async function enable() {
    if (browser.supported === false) throw new Error('Este navegador no admite notificaciones push.');
    let permission = browser.permission();
    if (permission === 'default') permission = await browser.requestPermission();
    if (permission !== 'granted') throw new Error('Activa el permiso de notificaciones en el navegador para continuar.');

    const configResponse = await api(`${endpoint}/public-config`, { credentials: 'include' });
    if (!configResponse.ok) throw new Error('No se pudo consultar la configuración de notificaciones.');
    const config = await configResponse.json() as { publicKey: string | null; configured: boolean };
    if (!config.configured || !config.publicKey) throw new Error('Falta configurar la clave pública de notificaciones en el servidor.');

    const registration = await browser.register('/sw.js');
    const subscription = await registration.pushManager.getSubscription() ?? await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: decodeKey(config.publicKey),
    });
    const body = subscription.toJSON();
    if (!body.endpoint || !body.keys?.p256dh || !body.keys.auth) throw new Error('El navegador devolvió una suscripción incompleta.');
    const response = await api(`${endpoint}/subscriptions`, {
      method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!response.ok) throw new Error('No se pudo guardar este dispositivo. Inicia sesión e inténtalo nuevamente.');
  }

  async function disable() {
    if (browser.supported === false) throw new Error('Este navegador no admite notificaciones push.');
    const registration = await browser.register('/sw.js');
    const subscription = await registration.pushManager.getSubscription();
    if (!subscription) return;
    const response = await api(`${endpoint}/subscriptions`, {
      method: 'DELETE', credentials: 'include', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint: subscription.endpoint }),
    });
    if (!response.ok) throw new Error('No se pudo actualizar el registro en el servidor; inténtalo nuevamente.');
    await subscription.unsubscribe();
  }

  return { enable, disable };
}

const TOKEN_KEY = 'de_token';
export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t: string) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export async function apiRequest(path: string, init: RequestInit = {}) {
  const token = tokenStore.get();
  const headers = new Headers(init.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const url = path.startsWith('http') ? path : `${API_URL}${path}`;
  const response = await fetch(url, { ...init, headers });
  if (response.status === 401 && token) {
    tokenStore.clear();
    window.location.reload();
  }
  return response;
}
