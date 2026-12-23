export type WebhookPlatform =
  | 'facebook'
  | 'instagram'
  | 'whatsapp'
  | 'telegram'
  | 'gmail'
  | 'linkedin'
  | 'twitter';

export type WebhookEventType = 'message' | 'comment' | 'email' | 'mention';

export interface WebhookSender {
  id: string;
  name: string | null;
}

export interface NormalizedWebhookEvent {
  id: string;
  platform: WebhookPlatform;
  type: WebhookEventType;
  accountId: string;
  from: WebhookSender;
  text: string;
  at: number;
}
