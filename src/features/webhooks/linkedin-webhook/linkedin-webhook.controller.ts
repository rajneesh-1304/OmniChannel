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
  LinkedInWebhookAdapter,
  LinkedInWebhookPayload,
} from '../../../infrastructure/webhooks/linkedin-webhook.adapter';
import { WebhookSignatureVerifier } from '../../../infrastructure/webhooks/webhook-signature.verifier';
import { IngestWebhookEventsCommand } from '../ingest-webhook/ingest-webhook.command';
import { IngestWebhookEventsHandler } from '../ingest-webhook/ingest-webhook.handler';
import { parseWebhookJsonBody } from '../webhook-request.util';

@Controller('webhooks/linkedin')
export class LinkedInWebhookController {
  private readonly logger = new Logger(LinkedInWebhookController.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly signatureVerifier: WebhookSignatureVerifier,
    private readonly linkedInAdapter: LinkedInWebhookAdapter,
    private readonly ingestHandler: IngestWebhookEventsHandler,
  ) {}

  /**
   * Handles LinkedIn webhook URL ownership validation via HMAC-SHA256 challengeResponse.
   */
  @Get()
  verify(
    @Query('challengeCode') challengeCode: string | undefined,
    @Res() res: Response,
  ): Response {
    if (!challengeCode) {
      return res.sendStatus(HttpStatus.BAD_REQUEST);
    }

    const clientSecret = this.configService.get<string>(
      'LINKEDIN_CLIENT_SECRET',
    );
    if (!clientSecret) {
      return res.sendStatus(HttpStatus.FORBIDDEN);
    }

    const challengeResponse =
      this.signatureVerifier.computeLinkedInChallengeResponse(
        challengeCode,
        clientSecret,
      );

    return res.status(HttpStatus.OK).json({
      challengeCode,
      challengeResponse,
    });
  }

  /**
   * Verifies LinkedIn's X-LI-Signature header and ingests LinkedIn webhook events.
   */
  @Post()
  async receive(
    @Req() req: RawBodyRequest<Request>,
    @Res() res: Response,
  ): Promise<Response> {
    if (!Buffer.isBuffer(req.rawBody)) {
      return res.sendStatus(HttpStatus.BAD_REQUEST);
    }

    const clientSecret = this.configService.get<string>(
      'LINKEDIN_CLIENT_SECRET',
    );
    const signature = req.get('x-li-signature');

    if (
      !this.signatureVerifier.verifyLinkedInSignature(
        req.rawBody,
        signature,
        clientSecret,
      )
    ) {
      return res.sendStatus(HttpStatus.UNAUTHORIZED);
    }

    const payload = parseWebhookJsonBody<LinkedInWebhookPayload>(req, res);
    if (!payload) {
      return res;
    }

    try {
      const events = this.linkedInAdapter.fromLinkedIn(payload);
      await this.ingestHandler.handle(new IngestWebhookEventsCommand(events));
      return res.sendStatus(HttpStatus.OK);
    } catch (error) {
      this.logger.error('Failed to process LinkedIn webhook', error);
      return res.sendStatus(HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }
}
