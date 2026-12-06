import { MODULE_METADATA } from '@nestjs/common/constants';
import { JwtModule } from '@nestjs/jwt';
import { describe, expect, it } from 'vitest';
import { AuthModule } from './auth.module';

describe('AuthModule', () => {
  it('exports the JWT provider required by guards in importing modules', () => {
    const exported = Reflect.getMetadata(MODULE_METADATA.EXPORTS, AuthModule) as unknown[];
    expect(exported).toContain(JwtModule);
  });
});
