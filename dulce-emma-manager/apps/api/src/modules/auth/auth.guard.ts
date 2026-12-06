import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

export type Assignee = 'YOU' | 'WIFE';
export type SessionUser = { id: string; username: string; displayName: string; assignee: Assignee };
type RequestWithUser = { headers: { authorization?: string }; user?: SessionUser };

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const header = request.headers.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
    if (!token) throw new UnauthorizedException('Inicia sesion para continuar.');

    try {
      const payload = await this.jwt.verifyAsync<Record<string, unknown>>(token);
      if (typeof payload.sub !== 'string' || typeof payload.username !== 'string' ||
          typeof payload.displayName !== 'string' || !['YOU', 'WIFE'].includes(String(payload.assignee))) {
        throw new UnauthorizedException();
      }
      request.user = {
        id: payload.sub,
        username: payload.username,
        displayName: payload.displayName,
        assignee: payload.assignee as Assignee,
      };
      return true;
    } catch {
      throw new UnauthorizedException('La sesion vencio. Inicia sesion nuevamente.');
    }
  }
}
