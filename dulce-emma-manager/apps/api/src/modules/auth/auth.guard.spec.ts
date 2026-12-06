import { describe, expect, it, vi } from 'vitest';
import { UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from './auth.guard';

const contextFor = (request: any) => ({
  switchToHttp: () => ({ getRequest: () => request }),
}) as any;

describe('AuthGuard', () => {
  it('rejects requests without a session cookie', async () => {
    const guard = new AuthGuard({ verifyAsync: vi.fn() } as any);
    await expect(guard.canActivate(contextFor({ headers: {} }))).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('attaches the signed user to an authenticated request', async () => {
    const request: any = { headers: { cookie: 'other=value; de_session=token-1' } };
    const jwt = { verifyAsync: vi.fn().mockResolvedValue({
      sub: 'user-1', username: 'german', displayName: 'German', assignee: 'YOU',
    }) };
    const guard = new AuthGuard(jwt as any);

    await expect(guard.canActivate(contextFor(request))).resolves.toBe(true);
    expect(request.user).toEqual({ id: 'user-1', username: 'german', displayName: 'German', assignee: 'YOU' });
    expect(jwt.verifyAsync).toHaveBeenCalledWith('token-1');
  });
});

