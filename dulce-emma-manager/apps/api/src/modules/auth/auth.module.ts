import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller';
import { AuthGuard } from './auth.guard';
import { AuthService } from './auth.service';

const localOnlySecret = 'dulce-emma-local-session-secret-change-before-deploy';

@Module({
  imports: [JwtModule.register({
    secret: process.env.SESSION_SECRET ?? localOnlySecret,
    signOptions: { expiresIn: 60 * 60 * 24 * 7 },
  })],
  controllers: [AuthController],
  providers: [AuthService, AuthGuard],
  exports: [AuthGuard, JwtModule],
})
export class AuthModule {}
