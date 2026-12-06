import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

export type Assignee = 'YOU' | 'WIFE';
export type SessionUser = { id: string; username: string; displayName: string; assignee: Assignee };
type RequestWithUser = { headers: { cookie?: string }; user?: SessionUser };

function sessionCookie(header: string | undefined) {
  const value = header?.split(';').map((part) => part.trim()).find((part) => part.startsWith('de_session='));
  if (!value) return undefined;
  try { return decodeURIComponent(value.slice('de_session='.length)); } catch { return undefined; }
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const token = sessionCookie(request.headers.cookie);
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
