import { ReminderJob } from './reminder-rules';

export type NotificationTask = { id: string; title: string; status: 'TODO' | 'DONE' };
export type NotificationPayload = { title: string; body: string; tag: string; url: string };

const MAX_BODY_BYTES = 2700;

export function createNotificationPayload(job: ReminderJob, tasks: NotificationTask[]): NotificationPayload {
  const daily = job.kind === 'DAILY_BRIEF';
  const title = daily ? 'Dulce Emma - Resumen diario' : 'Dulce Emma - Tareas que vencen hoy';
  if (daily && tasks.length === 0) {
    return { title, body: 'No hay tareas pendientes.', tag: job.key, url: '/' };
  }

  const heading = daily ? 'Tareas pendientes (' + tasks.length + '):' : 'Vencen hoy (' + tasks.length + '):';
  const lines = [heading];
  let included = 0;
  for (const task of tasks) {
    const line = '- ' + task.title.replace(/[\r\n]/g, ' ').trim();
    const remaining = tasks.length - included - 1;
    const suffix = remaining > 0 ? '\n... y ' + remaining + ' más. Abre la app para verlas.' : '';
    const candidate = lines.join('\n') + '\n' + line + suffix;
    if (Buffer.byteLength(candidate, 'utf8') > MAX_BODY_BYTES) break;
    lines.push(line);
    included += 1;
  }

  if (included < tasks.length) {
    lines.push('... y ' + (tasks.length - included) + ' más. Abre la app para verlas.');
  }
  return { title, body: lines.join('\n'), tag: job.key, url: '/' };
}

