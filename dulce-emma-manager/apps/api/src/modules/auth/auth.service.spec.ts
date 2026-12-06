import { describe, expect, it, vi } from 'vitest';
import { UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { hashPassword } from './password';

describe('AuthService.login', () => {
  it('returns a signed session and safe user data for valid credentials', async () => {
    const user = {
      id: 'user-1',
      username: 'german',
      displayName: 'German',
      assignee: 'YOU',
      passwordHash: await hashPassword('strong passphrase'),
    };
    const prisma = { user: { findUnique: vi.fn().mockResolvedValue(user) } } as any;
    const jwt = { signAsync: vi.fn().mockResolvedValue('signed-session') } as any;
    const service = new AuthService(prisma, jwt);

    await expect(service.login('german', 'strong passphrase')).resolves.toEqual({
      token: 'signed-session',
      user: { id: 'user-1', username: 'german', displayName: 'German', assignee: 'YOU' },
    });
    expect(jwt.signAsync).toHaveBeenCalledWith({
      sub: 'user-1', username: 'german', displayName: 'German', assignee: 'YOU',
    });
  });

  it('rejects an unknown username and an incorrect password', async () => {
    const user = {
      id: 'user-1', username: 'german', displayName: 'German', assignee: 'YOU',
      passwordHash: await hashPassword('strong passphrase'),
    };
    const prisma = { user: { findUnique: vi.fn()
      .mockResolvedValueOnce(null).mockResolvedValueOnce(user) } } as any;
    const service = new AuthService(prisma, { signAsync: vi.fn() } as any);

    await expect(service.login('unknown', 'strong passphrase')).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(service.login('german', 'wrong')).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
