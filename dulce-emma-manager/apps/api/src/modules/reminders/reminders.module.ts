import { Module } from '@nestjs/common';
import * as webPush from 'web-push';
import { AuthModule } from '../auth/auth.module';
import { RemindersController } from './reminders.controller';
import { ReminderScheduler } from './reminder-scheduler';
import { RemindersService, WEB_PUSH } from './reminders.service';

@Module({
  imports: [AuthModule],
  controllers: [RemindersController],
  providers: [
    RemindersService,
    ReminderScheduler,
    { provide: WEB_PUSH, useValue: webPush },
  ],
  exports: [RemindersService],
})
export class RemindersModule {}
