import { Injectable } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../prisma.service';
import { RemindersService } from './reminders.service';
import { getDueNotificationJobs } from './reminder-rules';

@Injectable()
export class ReminderScheduler {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reminders: RemindersService,
  ) {}

  @Cron('* * * * *', { timeZone: 'America/Santiago' })
  async run() {
    await this.runAt(new Date());
  }

  async runAt(now: Date) {
    const tasks = await this.prisma.task.findMany({
      where: { status: 'TODO' },
      select: { id: true, title: true, assignee: true, dueDate: true, status: true },
    });
    for (const job of getDueNotificationJobs(tasks, now)) {
      await this.reminders.deliver(job);
    }
  }
}
