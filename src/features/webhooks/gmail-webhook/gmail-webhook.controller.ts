import {
  Controller,
  HttpStatus,
  Logger,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import {
  GmailPubSubPushPayload,
  GmailWebhookAdapter,
} from '../../../infrastructure/webhooks/gmail-webhook.adapter';
import { WebhookSignatureVerifier } from '../../../infrastructure/webhooks/webhook-signature.verifier';
import { IngestWebhookEventsCommand } from '../ingest-webhook/ingest-webhook.command';
import { IngestWebhookEventsHandler } from '../ingest-webhook/ingest-webhook.handler';
import { parseWebhookJsonBody } from '../webhook-request.util';

@Controller('webhooks/gmail')
export class GmailWebhookController {
  private readonly logger = new Logger(GmailWebhookController.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly signatureVerifier: WebhookSignatureVerifier,
    private readonly gmailAdapter: GmailWebhookAdapter,
    private readonly ingestHandler: IngestWebhookEventsHandler,
  ) {}

  /**
   * Verifies Google Cloud Pub/Sub push token and ingests Gmail mailbox push notifications.
   */
  @Post()
  async receive(
    @Query('token') queryToken: string | undefined,
    @Req() req: RawBodyRequest<Request>,
    @Res() res: Response,
  ): Promise<Response> {
    const expectedToken = this.configService.get<string>('GMAIL_PUBSUB_TOKEN');
    const authHeader = req.get('authorization');
    const bearerToken = authHeader?.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : undefined;
    const providedToken =
      queryToken ?? req.get('x-goog-channel-token') ?? bearerToken;

    if (
      !this.signatureVerifier.verifyGmailPubSubToken(
        providedToken,
        expectedToken,
      )
    ) {
      return res.sendStatus(HttpStatus.UNAUTHORIZED);
    }

    const payload = parseWebhookJsonBody<GmailPubSubPushPayload>(req, res);
    if (!payload) {
      return res;
    }

    try {
      const events = this.gmailAdapter.fromGmail(payload);
      await this.ingestHandler.handle(new IngestWebhookEventsCommand(events));
      return res.sendStatus(HttpStatus.OK);
    } catch (error) {
      this.logger.error('Failed to process Gmail webhook', error);
      return res.sendStatus(HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }
}
