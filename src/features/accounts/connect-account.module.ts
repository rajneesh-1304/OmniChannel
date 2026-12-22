import { Module } from '@nestjs/common';
import { ListAccountController } from './list-accounts/list-account.controller';
import { ListAccountHandler } from './list-accounts/list-account.handler';

@Module({
  controllers: [ListAccountController],
  providers: [ListAccountHandler],
})
export class ConnectAccountModule {}
