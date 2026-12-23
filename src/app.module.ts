import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ConnectAccountModule } from './features/accounts/connect-account.module';
import { AuthModule } from './features/auth/auth.module';
import { NotificationsModule } from './features/notifications/notifications.module';
import { WebhooksModule } from './features/webhooks/webhooks.module';
import { DatabaseModule } from './infrastructure/database/database.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    DatabaseModule,
    AuthModule,
    ConnectAccountModule,
    NotificationsModule,
    WebhooksModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
