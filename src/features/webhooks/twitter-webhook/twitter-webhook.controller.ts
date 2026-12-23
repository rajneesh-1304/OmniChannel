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
  TwitterWebhookAdapter,
  TwitterWebhookPayload,
} from '../../../infrastructure/webhooks/twitter-webhook.adapter';
import { WebhookSignatureVerifier } from '../../../infrastructure/webhooks/webhook-signature.verifier';
import { IngestWebhookEventsCommand } from '../ingest-webhook/ingest-webhook.command';
import { IngestWebhookEventsHandler } from '../ingest-webhook/ingest-webhook.handler';
import { parseWebhookJsonBody } from '../webhook-request.util';

@Controller('webhooks/twitter')
export class TwitterWebhookController {
  private readonly logger = new Logger(TwitterWebhookController.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly signatureVerifier: WebhookSignatureVerifier,
    private readonly twitterAdapter: TwitterWebhookAdapter,
    private readonly ingestHandler: IngestWebhookEventsHandler,
  ) {}

  /**
   * Handles X/Twitter Account Activity API CRC challenge verification.
   */
  @Get()
  verify(
    @Query('crc_token') crcToken: string | undefined,
    @Res() res: Response,
  ): Response {
    if (!crcToken) {
      return res.sendStatus(HttpStatus.BAD_REQUEST);
    }

    const consumerSecret = this.configService.get<string>(
      'TWITTER_CONSUMER_SECRET',
    );
    if (!consumerSecret) {
      return res.sendStatus(HttpStatus.FORBIDDEN);
    }

    const responseToken = this.signatureVerifier.computeTwitterCrcResponse(
      crcToken,
      consumerSecret,
    );

    return res.status(HttpStatus.OK).json({
      response_token: responseToken,
    });
  }

  /**
   * Verifies X/Twitter's x-twitter-webhooks-signature header and ingests DM/mention events.
   */
  @Post()
  async receive(
    @Req() req: RawBodyRequest<Request>,
    @Res() res: Response,
  ): Promise<Response> {
    if (!Buffer.isBuffer(req.rawBody)) {
      return res.sendStatus(HttpStatus.BAD_REQUEST);
    }

    const consumerSecret = this.configService.get<string>(
      'TWITTER_CONSUMER_SECRET',
    );
    const signature = req.get('x-twitter-webhooks-signature');

    if (
      !this.signatureVerifier.verifyTwitterSignature(
        req.rawBody,
        signature,
        consumerSecret,
      )
    ) {
      return res.sendStatus(HttpStatus.UNAUTHORIZED);
    }

    const payload = parseWebhookJsonBody<TwitterWebhookPayload>(req, res);
    if (!payload) {
      return res;
    }

    try {
      const events = this.twitterAdapter.fromTwitter(payload);
      await this.ingestHandler.handle(new IngestWebhookEventsCommand(events));
      return res.sendStatus(HttpStatus.OK);
    } catch (error) {
      this.logger.error('Failed to process Twitter webhook', error);
      return res.sendStatus(HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }
}
