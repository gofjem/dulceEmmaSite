import { Inject, Injectable } from '@nestjs/common';
import { DeliveryStatus, ReminderKind, TaskStatus } from '@prisma/client';
import { PrismaService } from '../prisma.service';
import { ReminderJob } from './reminder-rules';
import { createNotificationPayload } from './reminder-message';

export const WEB_PUSH = Symbol('WEB_PUSH');
export type BrowserSubscription = { endpoint: string; keys: { p256dh: string; auth: string } };
export type PushGateway = {
  setVapidDetails(subject: string, publicKey: string, privateKey: string): void;
  sendNotification(subscription: BrowserSubscription, payload: string): Promise<unknown>;
};

@Injectable()
export class RemindersService {
  constructor(private readonly prisma: PrismaService, @Inject(WEB_PUSH) private readonly push: PushGateway) {}

  private get vapid() {
    const publicKey = process.env.VAPID_PUBLIC_KEY;
    const privateKey = process.env.VAPID_PRIVATE_KEY;
    if (!publicKey || !privateKey) return null;
    return { publicKey, privateKey, subject: process.env.VAPID_SUBJECT ?? 'https://dulceemma.cl' };
  }

  getPublicConfig() { return { publicKey: this.vapid?.publicKey ?? null, configured: Boolean(this.vapid) }; }

  async getStatus(userId: string) {
    return { configured: Boolean(this.vapid), deviceCount: await this.prisma.pushSubscription.count({ where: { userId } }) };
  }

  async saveSubscription(userId: string, subscription: BrowserSubscription) {
    return this.prisma.pushSubscription.upsert({
      where: { endpoint: subscription.endpoint },
      create: { endpoint: subscription.endpoint, p256dh: subscription.keys.p256dh, auth: subscription.keys.auth, userId },
      update: { p256dh: subscription.keys.p256dh, auth: subscription.keys.auth, userId },
    });
  }

  async removeSubscription(userId: string, endpoint: string) {
    await this.prisma.pushSubscription.deleteMany({ where: { userId, endpoint } });
  }

  async deliver(job: ReminderJob) {
    const vapid = this.vapid;
    if (!vapid) return;
    this.push.setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);

    const user = await this.prisma.user.findUnique({ where: { assignee: job.recipient } });
    if (!user) return;
    const prior = await this.prisma.notificationDelivery.findUnique({ where: { dedupeKey: job.key } });
    if (prior?.status === DeliveryStatus.SENT) return;

    const date = job.key.split(':')[1];
    if (!date) return;
    const delivery = await this.prisma.notificationDelivery.upsert({
      where: { dedupeKey: job.key },
      create: { dedupeKey: job.key, kind: job.kind as ReminderKind, scheduledDate: date, recipientId: user.id, status: DeliveryStatus.PENDING },
      update: {},
    });
    const now = new Date();
    const claimed = await this.prisma.notificationDelivery.updateMany({
      where: {
        id: delivery.id,
        OR: [
          { status: { in: [DeliveryStatus.PENDING, DeliveryStatus.FAILED] } },
          { status: DeliveryStatus.PROCESSING, lastAttemptAt: { lt: new Date(now.getTime() - 5 * 60_000) } },
        ],
      },
      data: { status: DeliveryStatus.PROCESSING, attempts: { increment: 1 }, lastAttemptAt: now },
    });
    if (claimed.count === 0) return;

    try {
      const tasks = await this.prisma.task.findMany({
        where: { status: TaskStatus.TODO, ...(job.kind === 'DAILY_BRIEF' ? {} : { id: { in: job.taskIds } }) },
        orderBy: [{ dueDate: 'asc' }, { createdAt: 'asc' }],
        select: { id: true, title: true, status: true, dueDate: true },
      });
      const included = job.kind === 'DAILY_BRIEF' ? tasks : tasks.filter((task) => task.dueDate?.toISOString().slice(0, 10) === date);
      if (job.kind !== 'DAILY_BRIEF' && included.length === 0) {
        await this.prisma.notificationDelivery.update({ where: { id: delivery.id }, data: { status: DeliveryStatus.SENT, sentAt: new Date() } });
        return;
      }

      const subscriptions = await this.prisma.pushSubscription.findMany({ where: { userId: user.id } });
      const payload = JSON.stringify(createNotificationPayload(job, included));
      let failed = subscriptions.length === 0;
      for (const subscription of subscriptions) {
        try {
          await this.push.sendNotification({ endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } }, payload);
        } catch (error) {
          const statusCode = (error as { statusCode?: number }).statusCode;
          if (statusCode === 404 || statusCode === 410) {
            await this.prisma.pushSubscription.deleteMany({ where: { id: subscription.id } });
          } else {
            failed = true;
          }
        }
      }
      const status = failed ? DeliveryStatus.FAILED : DeliveryStatus.SENT;
      await this.prisma.notificationDelivery.update({
        where: { id: delivery.id },
        data: { status, ...(status === DeliveryStatus.SENT ? { sentAt: new Date() } : {}) },
      });
    } catch (error) {
      await this.prisma.notificationDelivery.update({ where: { id: delivery.id }, data: { status: DeliveryStatus.FAILED } });
      throw error;
    }
  }
}
