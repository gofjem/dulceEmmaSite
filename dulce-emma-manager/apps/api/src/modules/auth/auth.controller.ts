import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { AuthGuard, SessionUser } from './auth.guard';
import { LoginDto } from './auth.dto';

type RequestWithUser = Request & { user: SessionUser };
const COOKIE = 'de_session';
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('setup')
  @HttpCode(HttpStatus.CREATED)
  setup(@Body() body: { users: Array<{ displayName: string; username: string; password: string; assignee: 'YOU' | 'WIFE' }> }) {
    return this.auth.setup(body.users);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() body: LoginDto, @Res({ passthrough: true }) response: Response) {
    const { token, user } = await this.auth.login(body.username, body.password);
    const isProd = process.env.NODE_ENV === 'production';
    response.cookie(COOKIE, token, {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? 'none' : 'lax',
      path: '/',
      maxAge: WEEK_MS,
    });
    return { user };
  }

  @Get('me')
  @UseGuards(AuthGuard)
  me(@Req() request: RequestWithUser) {
    return { user: request.user };
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  logout(@Res({ passthrough: true }) response: Response) {
    const isProd = process.env.NODE_ENV === 'production';
    response.clearCookie(COOKIE, {
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? 'none' : 'lax',
      path: '/',
    });
  }
}
