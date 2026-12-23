import { Global, Module } from '@nestjs/common';
import { SessionAuthGuard } from '../../infrastructure/auth/session-auth.guard';
import { SessionTokenService } from '../../infrastructure/auth/session-token.service';
import { AuthController } from './auth.controller';

@Global()
@Module({
  controllers: [AuthController],
  providers: [SessionTokenService, SessionAuthGuard],
  exports: [SessionTokenService, SessionAuthGuard],
})
export class AuthModule {}
