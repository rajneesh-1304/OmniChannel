import { Module } from '@nestjs/common';
import { AddAccountController } from './add-account/add-account.controller';
import { AddAccountHandler } from './add-account/add-account.handler';
import { ListAccountController } from './list-accounts/list-account.controller';
import { ListAccountHandler } from './list-accounts/list-account.handler';

@Module({
  controllers: [ListAccountController, AddAccountController],
  providers: [ListAccountHandler, AddAccountHandler],
})
export class ConnectAccountModule {}
