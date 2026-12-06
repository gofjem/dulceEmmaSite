import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma.service';
import { verifyPassword } from './password';

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService, private readonly jwt: JwtService) {}

  async login(username: string, password: string) {
    const normalized = username.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { username: normalized } });
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      throw new UnauthorizedException('Usuario o contraseña incorrectos.');
    }
    const token = await this.jwt.signAsync({ sub: user.id, username: user.username, displayName: user.displayName, assignee: user.assignee });
    return {
      token,
      user: { id: user.id, username: user.username, displayName: user.displayName, assignee: user.assignee },
    };
  }
}
