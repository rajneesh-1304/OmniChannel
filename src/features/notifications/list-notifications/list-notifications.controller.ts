import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import type { AuthenticatedRequest } from '../../../domain/auth/authenticated-user';
import { SessionAuthGuard } from '../../../infrastructure/auth/session-auth.guard';
import {
  ListNotificationsHandler,
  ListNotificationsResult,
} from './list-notifications.handler';
import { ListNotificationsQuery } from './list-notifications.query';

@Controller('notifications')
@UseGuards(SessionAuthGuard)
export class ListNotificationsController {
  constructor(private readonly handler: ListNotificationsHandler) {}

  @Get()
  async handle(
    @Req() req: AuthenticatedRequest,
    @Query('limit') limit?: string,
    @Query('before') before?: string,
  ): Promise<ListNotificationsResult> {
    const query = new ListNotificationsQuery({
      userId: req.user.id,
      limit,
      before,
    });
    return await this.handler.handle(query);
  }
}
