import {
  Controller,
  HttpStatus,
  Logger,
  Param,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import {
  TelegramUpdatePayload,
  TelegramWebhookAdapter,
} from '../../../infrastructure/webhooks/telegram-webhook.adapter';
import { WebhookSignatureVerifier } from '../../../infrastructure/webhooks/webhook-signature.verifier';
import { IngestWebhookEventsCommand } from '../ingest-webhook/ingest-webhook.command';
import { IngestWebhookEventsHandler } from '../ingest-webhook/ingest-webhook.handler';
import { parseWebhookJsonBody } from '../webhook-request.util';

@Controller('webhooks/telegram')
export class TelegramWebhookController {
  private readonly logger = new Logger(TelegramWebhookController.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly signatureVerifier: WebhookSignatureVerifier,
    private readonly telegramAdapter: TelegramWebhookAdapter,
    private readonly ingestHandler: IngestWebhookEventsHandler,
  ) {}

  /**
   * Verifies Telegram's secret token header and ingests updates scoped to a specific connected bot account.
   */
  @Post(':accountId')
  async receiveForAccount(
    @Param('accountId') accountId: string,
    @Req() req: RawBodyRequest<Request>,
    @Res() res: Response,
  ): Promise<Response> {
    const normalizedId = accountId.trim();
    if (!normalizedId || normalizedId.length > 255) {
      return res.sendStatus(HttpStatus.BAD_REQUEST);
    }
    return this.handleWebhook(req, res, normalizedId);
  }

  /**
   * Fallback endpoint when using a single shared Telegram bot with providerAccountId="bot".
   */
  @Post()
  async receiveDefault(
    @Req() req: RawBodyRequest<Request>,
    @Res() res: Response,
  ): Promise<Response> {
    return this.handleWebhook(req, res, 'bot');
  }

  private async handleWebhook(
    req: RawBodyRequest<Request>,
    res: Response,
    accountId: string,
  ): Promise<Response> {
    const expectedSecret = this.configService.get<string>('TELEGRAM_SECRET');
    const headerSecret = req.get('x-telegram-bot-api-secret-token');

    if (
      !this.signatureVerifier.verifyTelegramSecret(headerSecret, expectedSecret)
    ) {
      return res.sendStatus(HttpStatus.UNAUTHORIZED);
    }

    const payload = parseWebhookJsonBody<TelegramUpdatePayload>(req, res);
    if (!payload) {
      return res;
    }

    try {
      const events = this.telegramAdapter.fromTelegram(payload, accountId);
      await this.ingestHandler.handle(new IngestWebhookEventsCommand(events));
      return res.sendStatus(HttpStatus.OK);
    } catch (error) {
      this.logger.error('Failed to process Telegram webhook', error);
      return res.sendStatus(HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }
}
