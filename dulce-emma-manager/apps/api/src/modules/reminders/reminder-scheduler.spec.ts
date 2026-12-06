import { describe, expect, it, vi } from 'vitest';
import { ReminderScheduler } from './reminder-scheduler';

describe('ReminderScheduler', () => {
  it('loads pending tasks and delivers only the current Santiago schedule', async () => {
    const pending = [{ id: 'task-1', title: 'Prepare orders', assignee: 'YOU', dueDate: new Date('2026-11-10T03:00:00.000Z'), status: 'TODO' }];
    const prisma = { task: { findMany: vi.fn().mockResolvedValue(pending) } };
    const reminders = { deliver: vi.fn() };
    const scheduler = new ReminderScheduler(prisma as any, reminders as any);
    await scheduler.runAt(new Date('2026-11-10T11:00:00.000Z'));
    expect(prisma.task.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { status: 'TODO' } }));
    expect(reminders.deliver).toHaveBeenCalledWith(expect.objectContaining({ kind: 'DAILY_BRIEF', recipient: 'YOU' }));
    expect(reminders.deliver).toHaveBeenCalledWith(expect.objectContaining({ kind: 'DAILY_BRIEF', recipient: 'WIFE' }));
  });
});
