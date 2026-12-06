import { describe, expect, it } from 'vitest';
import { createNotificationPayload } from './reminder-message';

describe('createNotificationPayload', () => {
  it('puts the complete daily pending-task list in the notification body', () => {
    const payload = createNotificationPayload({
      key: 'brief:2026-11-10:YOU', kind: 'DAILY_BRIEF', recipient: 'YOU', taskIds: ['1', '2'],
    }, [
      { id: '1', title: 'Prepare Saturday orders', status: 'TODO' },
      { id: '2', title: 'Buy flour', status: 'TODO' },
    ]);

    expect(payload.title).toContain('Resumen');
    expect(payload.body).toContain('Prepare Saturday orders');
    expect(payload.body).toContain('Buy flour');
    expect(payload.tag).toBe('brief:2026-11-10:YOU');
  });

  it('keeps long summaries within the push payload budget and says when the list continues', () => {
    const tasks = Array.from({ length: 80 }, (_, index) => ({
      id: String(index), title: 'Task ' + index + ' ' + 'x'.repeat(150), status: 'TODO' as const,
    }));
    const payload = createNotificationPayload({
      key: 'brief:2026-11-10:YOU', kind: 'DAILY_BRIEF', recipient: 'YOU', taskIds: tasks.map((task) => task.id),
    }, tasks);

    expect(Buffer.byteLength(payload.body, 'utf8')).toBeLessThan(2800);
    expect(payload.body).toContain('más');
    expect(payload.url).toBe('/');
  });

  it('explains when there are no pending tasks', () => {
    const payload = createNotificationPayload({
      key: 'brief:2026-11-10:YOU', kind: 'DAILY_BRIEF', recipient: 'YOU', taskIds: [],
    }, []);
    expect(payload.body).toContain('No hay tareas pendientes');
  });
});
