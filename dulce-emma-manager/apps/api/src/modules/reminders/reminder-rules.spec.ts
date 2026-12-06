import { describe, expect, it } from 'vitest';
import { getDueNotificationJobs } from './reminder-rules';

const task = (id: string, assignee: 'YOU' | 'WIFE', dueDate: string | null, status: 'TODO' | 'DONE' = 'TODO') => ({
  id, title: id, assignee, dueDate: dueDate ? new Date(dueDate) : null, status,
});

describe('getDueNotificationJobs', () => {
  it('sends the full pending task list to both users in the daily brief', () => {
    const tasks = [
      task('today', 'YOU', '2026-11-10T00:00:00Z'),
      task('overdue', 'WIFE', '2026-11-09T00:00:00Z'),
      task('no-date', 'YOU', null),
      task('done', 'WIFE', '2026-11-10T00:00:00Z', 'DONE'),
    ];
    const jobs = getDueNotificationJobs(tasks, new Date('2026-11-10T11:07:00Z'))
      .filter((job) => job.kind === 'DAILY_BRIEF');

    expect(jobs.map((job) => job.recipient)).toEqual(['YOU', 'WIFE']);
    expect(jobs[0].taskIds).toEqual(['today', 'overdue', 'no-date']);
    expect(jobs[1].taskIds).toEqual(jobs[0].taskIds);
    expect(jobs[0].key).not.toBe(jobs[1].key);
  });

  it('alerts each assignee about their tasks due today at noon and 17:00', () => {
    const tasks = [
      task('you-today', 'YOU', '2026-11-10T00:00:00Z'),
      task('wife-today', 'WIFE', '2026-11-10T00:00:00Z'),
      task('overdue', 'WIFE', '2026-11-09T00:00:00Z'),
      task('done-today', 'YOU', '2026-11-10T00:00:00Z', 'DONE'),
      task('no-date', 'YOU', null),
    ];

    const noon = getDueNotificationJobs(tasks, new Date('2026-11-10T15:05:00Z'))
      .filter((job) => job.kind !== 'DAILY_BRIEF');
    const evening = getDueNotificationJobs(tasks, new Date('2026-11-10T20:05:00Z'))
      .filter((job) => job.kind !== 'DAILY_BRIEF');

    expect(noon.map(({ kind, recipient, taskIds }) => ({ kind, recipient, taskIds }))).toEqual([
      { kind: 'DUE_NOON', recipient: 'YOU', taskIds: ['you-today'] },
      { kind: 'DUE_NOON', recipient: 'WIFE', taskIds: ['wife-today'] },
    ]);
    expect(evening.map(({ kind, recipient, taskIds }) => ({ kind, recipient, taskIds }))).toEqual([
      { kind: 'DUE_EVENING', recipient: 'YOU', taskIds: ['you-today'] },
      { kind: 'DUE_EVENING', recipient: 'WIFE', taskIds: ['wife-today'] },
    ]);
  });

  it('does not send a due-date alert for an overdue task', () => {
    const jobs = getDueNotificationJobs(
      [task('overdue', 'WIFE', '2026-11-09T00:00:00Z')],
      new Date('2026-11-10T15:05:00Z'),
    );
    expect(jobs.filter((job) => job.kind !== 'DAILY_BRIEF')).toEqual([]);
  });

  it('does not send due-date alerts after the 15-minute delivery window', () => {
    const jobs = getDueNotificationJobs(
      [task('today', 'YOU', '2026-11-10T00:00:00Z')],
      new Date('2026-11-10T15:16:00Z'),
    );
    expect(jobs.filter((job) => job.kind !== 'DAILY_BRIEF')).toEqual([]);
  });
});
