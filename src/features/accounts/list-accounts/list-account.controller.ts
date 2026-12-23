import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import type { AuthenticatedRequest } from '../../../domain/auth/authenticated-user';
import { SessionAuthGuard } from '../../../infrastructure/auth/session-auth.guard';
import { ListAccountHandler } from './list-account.handler';
import { ListAccountQuery } from './list-account.query';

@Controller('connect-accounts')
@UseGuards(SessionAuthGuard)
export class ListAccountController {
  constructor(private readonly handler: ListAccountHandler) {}

  @Get()
  public async handle(
    @Req() req: AuthenticatedRequest,
    @Query() queryParams: ListAccountQuery,
  ) {
    const query = new ListAccountQuery({
      ...queryParams,
      userId: req.user.id,
    });
    return await this.handler.handle(query);
  }
}
