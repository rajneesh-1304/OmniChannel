import { Module } from '@nestjs/common';
import { MetaWebhookAdapter } from '../../infrastructure/webhooks/meta-webhook.adapter';
import { TelegramWebhookAdapter } from '../../infrastructure/webhooks/telegram-webhook.adapter';
import { WebhookSignatureVerifier } from '../../infrastructure/webhooks/webhook-signature.verifier';
import { IngestWebhookEventsHandler } from './ingest-webhook/ingest-webhook.handler';
import { MetaWebhookController } from './meta-webhook/meta-webhook.controller';
import { NotificationStreamService } from './stream-notifications/notification-stream.service';
import { StreamNotificationsController } from './stream-notifications/stream-notifications.controller';
import { TelegramWebhookController } from './telegram-webhook/telegram-webhook.controller';

@Module({
  controllers: [
    MetaWebhookController,
    TelegramWebhookController,
    StreamNotificationsController,
  ],
  providers: [
    MetaWebhookAdapter,
    TelegramWebhookAdapter,
    WebhookSignatureVerifier,
    IngestWebhookEventsHandler,
    NotificationStreamService,
  ],
  exports: [NotificationStreamService],
})
export class WebhooksModule {}
