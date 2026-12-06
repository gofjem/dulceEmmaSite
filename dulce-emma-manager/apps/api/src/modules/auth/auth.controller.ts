import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { AuthService } from './auth.service';
import { AuthGuard, SessionUser } from './auth.guard';
import { LoginDto } from './auth.dto';

type RequestWithUser = Request & { user: SessionUser };

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() body: LoginDto) {
    const { token, user } = await this.auth.login(body.username, body.password);
    return { token, user };
  }

  @Get('me')
  @UseGuards(AuthGuard)
  me(@Req() request: RequestWithUser) {
    return { user: request.user };
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  logout() { /* token lives in localStorage — client discards it */ }
}
