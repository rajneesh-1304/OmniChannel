import { Injectable } from '@nestjs/common';
import { NormalizedWebhookEvent } from '../../domain/webhooks/normalized-webhook-event';

export interface GmailPubSubPushPayload {
  message?: {
    data?: string;
    messageId?: string;
    publishTime?: string;
  };
  subscription?: string;
}

interface GmailPushData {
  emailAddress?: string;
  historyId?: string | number;
}

@Injectable()
export class GmailWebhookAdapter {
  /**
   * Normalizes a Google Cloud Pub/Sub push notification for Gmail into the common event shape.
   */
  fromGmail(payload: GmailPubSubPushPayload): NormalizedWebhookEvent[] {
    const encoded = payload?.message?.data;
    if (!encoded || typeof encoded !== 'string') {
      return [];
    }

    let decoded: GmailPushData;
    try {
      decoded = JSON.parse(
        Buffer.from(encoded, 'base64').toString('utf8'),
      ) as GmailPushData;
    } catch {
      return [];
    }

    const emailAddress = decoded.emailAddress?.trim().toLowerCase();
    const historyId =
      decoded.historyId !== undefined ? String(decoded.historyId) : '';

    if (!emailAddress || !historyId) {
      return [];
    }

    const parsedAt = payload.message?.publishTime
      ? Date.parse(payload.message.publishTime)
      : NaN;

    return [
      {
        id: `gmail:${emailAddress}:${historyId}`,
        platform: 'gmail',
        type: 'email',
        accountId: emailAddress,
        from: {
          id: emailAddress,
          name: 'Gmail',
        },
        text: `New Gmail activity (historyId: ${historyId})`,
        at: Number.isFinite(parsedAt) ? parsedAt : Date.now(),
      },
    ];
  }
}
