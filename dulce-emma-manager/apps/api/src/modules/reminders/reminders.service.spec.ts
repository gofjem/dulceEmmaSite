import { afterEach, describe, expect, it, vi } from 'vitest';
import { RemindersService } from './reminders.service';

const job = {
  key: 'noon:2026-11-10:YOU', kind: 'DUE_NOON' as const, recipient: 'YOU' as const, taskIds: ['task-1'],
};
const subscription = {
  endpoint: 'https://push.example.test/endpoint',
  keys: { p256dh: 'p256dh-value', auth: 'auth-value' },
};

afterEach(() => vi.unstubAllEnvs());

describe('RemindersService', () => {
  it('saves a device subscription for the signed-in user', async () => {
    const upsert = vi.fn();
    const service = new RemindersService({ pushSubscription: { upsert } } as any, {} as any);
    await service.saveSubscription('user-1', subscription);
    expect(upsert).toHaveBeenCalledWith({
      where: { endpoint: subscription.endpoint },
      create: { endpoint: subscription.endpoint, p256dh: 'p256dh-value', auth: 'auth-value', userId: 'user-1' },
      update: { p256dh: 'p256dh-value', auth: 'auth-value', userId: 'user-1' },
    });
  });

  it('removes a subscription only from the signed-in user', async () => {
    const deleteMany = vi.fn();
    const service = new RemindersService({ pushSubscription: { deleteMany } } as any, {} as any);
    await service.removeSubscription('user-1', subscription.endpoint);
    expect(deleteMany).toHaveBeenCalledWith({ where: { userId: 'user-1', endpoint: subscription.endpoint } });
  });

  it('sends a due reminder and marks it sent', async () => {
    vi.stubEnv('VAPID_PUBLIC_KEY', 'public-key');
    vi.stubEnv('VAPID_PRIVATE_KEY', 'private-key');
    const prisma = {
      notificationDelivery: {
        findUnique: vi.fn().mockResolvedValue(null),
        upsert: vi.fn().mockResolvedValue({ id: 'delivery-1', status: 'PENDING' }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }), update: vi.fn(),
      },
      user: { findUnique: vi.fn().mockResolvedValue({ id: 'user-1', assignee: 'YOU' }) },
      task: { findMany: vi.fn().mockResolvedValue([{ id: 'task-1', title: 'Prepare orders', status: 'TODO', dueDate: new Date('2026-11-10T00:00:00.000Z') }]) },
      pushSubscription: { findMany: vi.fn().mockResolvedValue([{ id: 'device-1', ...subscription }]) },
    } as any;
    const push = { setVapidDetails: vi.fn(), sendNotification: vi.fn().mockResolvedValue(undefined) };
    await new RemindersService(prisma, push as any).deliver(job);
    expect(push.sendNotification).toHaveBeenCalledOnce();
    expect(prisma.notificationDelivery.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ id: 'delivery-1' }) }));
    expect(prisma.notificationDelivery.update).toHaveBeenCalledWith({
      where: { id: 'delivery-1' }, data: expect.objectContaining({ status: 'SENT', sentAt: expect.any(Date) }),
    });
  });

  it('does not send when another scheduler already claimed the notification', async () => {
    vi.stubEnv('VAPID_PUBLIC_KEY', 'public-key'); vi.stubEnv('VAPID_PRIVATE_KEY', 'private-key');
    const prisma = {
      notificationDelivery: {
        findUnique: vi.fn().mockResolvedValue(null),
        upsert: vi.fn().mockResolvedValue({ id: 'delivery-1', status: 'PENDING' }),
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
      user: { findUnique: vi.fn().mockResolvedValue({ id: 'user-1' }) },
      task: { findMany: vi.fn().mockResolvedValue([]) },
      pushSubscription: { findMany: vi.fn().mockResolvedValue([]) },
    } as any;
    const push = { setVapidDetails: vi.fn(), sendNotification: vi.fn() };
    await new RemindersService(prisma, push as any).deliver(job);
    expect(push.sendNotification).not.toHaveBeenCalled();
  });

  it('removes expired subscriptions and continues sending to other devices', async () => {
    vi.stubEnv('VAPID_PUBLIC_KEY', 'public-key'); vi.stubEnv('VAPID_PRIVATE_KEY', 'private-key');
    const expired = { id: 'expired-device', endpoint: 'https://push.example.test/expired', p256dh: 'p', auth: 'a' };
    const active = { id: 'active-device', endpoint: 'https://push.example.test/active', p256dh: 'p', auth: 'a' };
    const prisma = {
      notificationDelivery: {
        findUnique: vi.fn().mockResolvedValue(null), upsert: vi.fn().mockResolvedValue({ id: 'delivery-1', status: 'PENDING' }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }), update: vi.fn(),
      },
      user: { findUnique: vi.fn().mockResolvedValue({ id: 'user-1' }) },
      task: { findMany: vi.fn().mockResolvedValue([{ id: 'task-1', title: 'Due today', status: 'TODO', dueDate: new Date('2026-11-10T00:00:00.000Z') }]) },
      pushSubscription: { findMany: vi.fn().mockResolvedValue([expired, active]), deleteMany: vi.fn() },
    } as any;
    const push = { setVapidDetails: vi.fn(), sendNotification: vi.fn()
      .mockRejectedValueOnce({ statusCode: 410 }).mockResolvedValueOnce(undefined) };
    await new RemindersService(prisma, push as any).deliver(job);
    expect(prisma.pushSubscription.deleteMany).toHaveBeenCalledWith({ where: { id: expired.id } });
    expect(push.sendNotification).toHaveBeenCalledTimes(2);
    expect(prisma.notificationDelivery.update).toHaveBeenCalledWith({
      where: { id: 'delivery-1' }, data: expect.objectContaining({ status: 'SENT' }),
    });
  });
});
