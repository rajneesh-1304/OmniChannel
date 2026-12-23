import {
  Controller,
  Get,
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
  MetaWebhookAdapter,
  MetaWebhookPayload,
} from '../../../infrastructure/webhooks/meta-webhook.adapter';
import { WebhookSignatureVerifier } from '../../../infrastructure/webhooks/webhook-signature.verifier';
import { IngestWebhookEventsCommand } from '../ingest-webhook/ingest-webhook.command';
import { IngestWebhookEventsHandler } from '../ingest-webhook/ingest-webhook.handler';
import { parseWebhookJsonBody } from '../webhook-request.util';

@Controller('webhooks/meta')
export class MetaWebhookController {
  private readonly logger = new Logger(MetaWebhookController.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly signatureVerifier: WebhookSignatureVerifier,
    private readonly metaAdapter: MetaWebhookAdapter,
    private readonly ingestHandler: IngestWebhookEventsHandler,
  ) {}

  /**
   * Handles Meta's one-time webhook verification challenge.
   */
  @Get()
  verify(
    @Query('hub.mode') mode: string | undefined,
    @Query('hub.verify_token') verifyToken: string | undefined,
    @Query('hub.challenge') challenge: string | undefined,
    @Res() res: Response,
  ): Response {
    const expectedToken = this.configService.get<string>('META_VERIFY_TOKEN');
    const isValid =
      Boolean(expectedToken) &&
      mode === 'subscribe' &&
      verifyToken === expectedToken;

    if (!isValid) {
      return res.sendStatus(HttpStatus.FORBIDDEN);
    }

    return res.type('text/plain').send(String(challenge ?? ''));
  }

  /**
   * Verifies Meta's HMAC-SHA256 signature and ingests Facebook, Instagram, and WhatsApp events.
   */
  @Post()
  async receive(
    @Req() req: RawBodyRequest<Request>,
    @Res() res: Response,
  ): Promise<Response> {
    if (!Buffer.isBuffer(req.rawBody)) {
      return res.sendStatus(HttpStatus.BAD_REQUEST);
    }

    const signature = req.get('x-hub-signature-256');
    const secrets = this.configService.get<string>('META_APP_SECRETS', '');
    if (
      !this.signatureVerifier.verifyMetaSignature(
        req.rawBody,
        signature,
        secrets,
      )
    ) {
      return res.sendStatus(HttpStatus.UNAUTHORIZED);
    }

    const payload = parseWebhookJsonBody<MetaWebhookPayload>(req, res);
    if (!payload) {
      return res;
    }

    try {
      const events = this.metaAdapter.fromMeta(payload);
      await this.ingestHandler.handle(new IngestWebhookEventsCommand(events));
      return res.sendStatus(HttpStatus.OK);
    } catch (error) {
      this.logger.error('Failed to process Meta webhook', error);
      return res.sendStatus(HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }
}
