import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { AuthenticatedRequest } from '../../../domain/auth/authenticated-user';
import { SessionAuthGuard } from '../../../infrastructure/auth/session-auth.guard';
import { ConnectedAccountItem } from '../connected-account.mapper';
import { AddAccountCommand } from './add-account.command';
import { AddAccountHandler } from './add-account.handler';

@Controller('connect-accounts')
@UseGuards(SessionAuthGuard)
export class AddAccountController {
  constructor(private readonly handler: AddAccountHandler) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  public async handle(
    @Req() req: AuthenticatedRequest,
    @Body() body: Partial<AddAccountCommand>,
  ): Promise<ConnectedAccountItem> {
    const command = new AddAccountCommand({
      ...body,
      userId: req.user.id,
    });
    return await this.handler.handle(command);
  }
}
