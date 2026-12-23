import { Injectable } from '@nestjs/common';
import { NormalizedWebhookEvent } from '../../domain/webhooks/normalized-webhook-event';

export interface TelegramUpdatePayload {
  message?: {
    message_id?: number;
    date?: number;
    text?: string;
    chat?: {
      id?: number | string;
    };
    from?: {
      id?: number | string;
      first_name?: string;
    };
  };
}

@Injectable()
export class TelegramWebhookAdapter {
  /**
   * Normalizes a Telegram Bot API webhook update into the common event shape.
   */
  fromTelegram(
    update: TelegramUpdatePayload,
    accountId = 'bot',
  ): NormalizedWebhookEvent[] {
    const message = update?.message;
    if (
      !message ||
      message.chat?.id === undefined ||
      message.message_id === undefined
    ) {
      return [];
    }

    return [
      {
        id: `telegram:${accountId}:${message.chat.id}:${message.message_id}`,
        platform: 'telegram',
        type: 'message',
        accountId,
        from: {
          id: String(message.from?.id ?? message.chat.id),
          name: message.from?.first_name ?? null,
        },
        text: message.text ?? '[attachment]',
        at: typeof message.date === 'number' ? message.date * 1000 : Date.now(),
      },
    ];
  }
}
