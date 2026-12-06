export type ReminderTask = {
  id: string;
  title: string;
  assignee: 'YOU' | 'WIFE';
  dueDate: Date | null;
  status: 'TODO' | 'DONE';
};

export type ReminderKind = 'DAILY_BRIEF' | 'DUE_NOON' | 'DUE_EVENING';

export type ReminderJob = {
  key: string;
  kind: ReminderKind;
  recipient: 'YOU' | 'WIFE';
  taskIds: string[];
};

const TIME_ZONE = 'America/Santiago';
const USERS = ['YOU', 'WIFE'] as const;
const WINDOWS = [
  { kind: 'DAILY_BRIEF', hour: 8 },
  { kind: 'DUE_NOON', hour: 12 },
  { kind: 'DUE_EVENING', hour: 17 },
] as const;

function santiagoTime(now: Date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const part = (type: string) => parts.find((value) => value.type === type)?.value ?? '';
  return {
    date: part('year') + '-' + part('month') + '-' + part('day'),
    minute: Number(part('hour')) * 60 + Number(part('minute')),
  };
}

export function getDueNotificationJobs(tasks: ReminderTask[], now: Date): ReminderJob[] {
  const { date, minute } = santiagoTime(now);
  const pending = tasks.filter((task) => task.status === 'TODO');
  const jobs: ReminderJob[] = [];

  for (const window of WINDOWS) {
    const scheduledMinute = window.hour * 60;
    if (minute < scheduledMinute || minute >= scheduledMinute + 15) continue;

    const kind = window.kind as ReminderKind;
    for (const recipient of USERS) {
      const taskIds = kind === 'DAILY_BRIEF'
        ? pending.map((task) => task.id)
        : pending
          .filter((task) => task.assignee === recipient && task.dueDate?.toISOString().slice(0, 10) === date)
          .map((task) => task.id);

      if (kind !== 'DAILY_BRIEF' && taskIds.length === 0) continue;
      const suffix = kind === 'DAILY_BRIEF' ? 'brief' : kind === 'DUE_NOON' ? 'noon' : 'evening';
      jobs.push({ key: suffix + ':' + date + ':' + recipient, kind, recipient, taskIds });
    }
  }

  return jobs;
}
