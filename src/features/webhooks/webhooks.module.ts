import { Module } from '@nestjs/common';
import { GmailWebhookAdapter } from '../../infrastructure/webhooks/gmail-webhook.adapter';
import { LinkedInWebhookAdapter } from '../../infrastructure/webhooks/linkedin-webhook.adapter';
import { MetaWebhookAdapter } from '../../infrastructure/webhooks/meta-webhook.adapter';
import { TelegramWebhookAdapter } from '../../infrastructure/webhooks/telegram-webhook.adapter';
import { TwitterWebhookAdapter } from '../../infrastructure/webhooks/twitter-webhook.adapter';
import { WebhookSignatureVerifier } from '../../infrastructure/webhooks/webhook-signature.verifier';
import { GmailWebhookController } from './gmail-webhook/gmail-webhook.controller';
import { IngestWebhookEventsHandler } from './ingest-webhook/ingest-webhook.handler';
import { LinkedInWebhookController } from './linkedin-webhook/linkedin-webhook.controller';
import { MetaWebhookController } from './meta-webhook/meta-webhook.controller';
import { NotificationStreamService } from './stream-notifications/notification-stream.service';
import { StreamNotificationsController } from './stream-notifications/stream-notifications.controller';
import { TelegramWebhookController } from './telegram-webhook/telegram-webhook.controller';
import { TwitterWebhookController } from './twitter-webhook/twitter-webhook.controller';

@Module({
  controllers: [
    MetaWebhookController,
    TelegramWebhookController,
    GmailWebhookController,
    LinkedInWebhookController,
    TwitterWebhookController,
    StreamNotificationsController,
  ],
  providers: [
    MetaWebhookAdapter,
    TelegramWebhookAdapter,
    GmailWebhookAdapter,
    LinkedInWebhookAdapter,
    TwitterWebhookAdapter,
    WebhookSignatureVerifier,
    IngestWebhookEventsHandler,
    NotificationStreamService,
  ],
  exports: [NotificationStreamService],
})
export class WebhooksModule {}
