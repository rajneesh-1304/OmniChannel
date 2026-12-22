import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ConnectAccountModule } from './features/connect-account/connect-account.module';
import { DatabaseModule } from './infrastructure/database/database.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    DatabaseModule,
    ConnectAccountModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
