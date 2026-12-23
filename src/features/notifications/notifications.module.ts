import { Module } from '@nestjs/common';
import { ListNotificationsController } from './list-notifications/list-notifications.controller';
import { ListNotificationsHandler } from './list-notifications/list-notifications.handler';

@Module({
  controllers: [ListNotificationsController],
  providers: [ListNotificationsHandler],
})
export class NotificationsModule {}
