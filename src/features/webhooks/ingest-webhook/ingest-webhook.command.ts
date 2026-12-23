import { NormalizedWebhookEvent } from '../../../domain/webhooks/normalized-webhook-event';

export class IngestWebhookEventsCommand {
  constructor(public readonly events: NormalizedWebhookEvent[]) {}
}
