import { describe, expect, it, vi } from 'vitest';
import { createPushClient } from './notifications';

const sub = { endpoint: 'https://push.example/sub', toJSON: () => ({ endpoint: 'https://push.example/sub', keys: { p256dh: 'p', auth: 'a' } }), unsubscribe: vi.fn().mockResolvedValue(true) };
function browser(permission = 'granted') {
  let active: typeof sub | null = null;
  const device = { ...sub, unsubscribe: vi.fn(async () => { active = null; return true; }) };
  const registration = { pushManager: {
    getSubscription: vi.fn(async () => active as any),
    subscribe: vi.fn(async () => { active = device; return device as any; }),
  } };
  return {
    permission: () => permission,
    requestPermission: vi.fn().mockResolvedValue(permission),
    register: vi.fn().mockResolvedValue(registration),
    unsubscribe: device.unsubscribe,
  } as any;
}

describe('push notifications', () => {
  it('reports a denied permission without registering a device', async () => {
    const platform = browser('denied');
    const api = vi.fn();
    const client = createPushClient(api, platform);
    await expect(client.enable()).rejects.toThrow(/permiso/i);
    expect(platform.register).not.toHaveBeenCalled();
  });

  it('subscribes the device and can unsubscribe it', async () => {
    const platform = browser();
    const api = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ publicKey: 'AQID', configured: true }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ ok: true }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ ok: true }) });
    const client = createPushClient(api, platform);
    await client.enable();
    await client.disable();
    expect(api).toHaveBeenCalledWith(expect.stringContaining('/reminders/subscriptions'), expect.objectContaining({ method: 'POST' }));
    expect(platform.unsubscribe).toHaveBeenCalledOnce();
    expect(api).toHaveBeenLastCalledWith(expect.stringContaining('/reminders/subscriptions'), expect.objectContaining({ method: 'DELETE' }));
  });
});
