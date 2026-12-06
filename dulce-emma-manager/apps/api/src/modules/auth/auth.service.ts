import { Injectable, UnauthorizedException, ConflictException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma.service';
import { verifyPassword, hashPassword } from './password';

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService, private readonly jwt: JwtService) {}

  async setup(users: Array<{ displayName: string; username: string; password: string; assignee: 'YOU' | 'WIFE' }>) {
    if (await this.prisma.user.count() > 0) {
      throw new ConflictException('Ya existen cuentas.');
    }
    const data = await Promise.all(users.map(async (u) => ({
      displayName: u.displayName,
      username: u.username.trim().toLowerCase(),
      assignee: u.assignee,
      passwordHash: await hashPassword(u.password),
    })));
    await this.prisma.user.createMany({ data });
  }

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
