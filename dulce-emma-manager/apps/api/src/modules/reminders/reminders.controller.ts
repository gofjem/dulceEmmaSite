import { Body, Controller, Delete, Get, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { IsNotEmpty, IsString, IsUrl, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { AuthGuard, SessionUser } from '../auth/auth.guard';
import { BrowserSubscription, RemindersService } from './reminders.service';

class SubscriptionKeysDto {
  @IsString() @IsNotEmpty() p256dh!: string;
  @IsString() @IsNotEmpty() auth!: string;
}
class SubscriptionDto {
  @IsUrl({ require_tld: true }) endpoint!: string;
  @ValidateNested() @Type(() => SubscriptionKeysDto) keys!: SubscriptionKeysDto;
}
class UnsubscribeDto {
  @IsUrl({ require_tld: true }) endpoint!: string;
}
type RequestWithUser = Request & { user: SessionUser };

@Controller('reminders')
export class RemindersController {
  constructor(private readonly reminders: RemindersService) {}

  @Get('public-config')
  publicConfig() { return this.reminders.getPublicConfig(); }

  @UseGuards(AuthGuard)
  @Get('status')
  status(@Req() request: RequestWithUser) { return this.reminders.getStatus(request.user.id); }

  @UseGuards(AuthGuard)
  @Post('subscriptions')
  subscribe(@Req() request: RequestWithUser, @Body() body: SubscriptionDto) {
    return this.reminders.saveSubscription(request.user.id, body as BrowserSubscription);
  }

  @UseGuards(AuthGuard)
  @Delete('subscriptions')
  async unsubscribe(@Req() request: RequestWithUser, @Body() body: UnsubscribeDto) {
    await this.reminders.removeSubscription(request.user.id, body.endpoint);
    return { ok: true };
  }
}
