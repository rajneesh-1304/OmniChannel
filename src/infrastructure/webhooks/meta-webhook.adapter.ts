import { Injectable } from '@nestjs/common';
import { NormalizedWebhookEvent } from '../../domain/webhooks/normalized-webhook-event';

interface MetaMessagingItem {
  sender?: { id?: string };
  timestamp?: number;
  message?: {
    mid?: string;
    text?: string;
    is_echo?: boolean;
  };
}

interface MetaChangeValue {
  item?: string;
  verb?: string;
  comment_id?: string;
  id?: string;
  message?: string;
  text?: string;
  from?: {
    id?: string;
    name?: string;
    username?: string;
  };
  metadata?: {
    phone_number_id?: string;
  };
  contacts?: Array<{
    wa_id?: string;
    profile?: { name?: string };
  }>;
  messages?: Array<{
    id?: string;
    from?: string;
    type?: string;
    timestamp?: string | number;
    text?: { body?: string };
  }>;
}

interface MetaChangeItem {
  field?: string;
  value?: MetaChangeValue;
}

interface MetaEntry {
  id?: string;
  time?: number;
  messaging?: MetaMessagingItem[];
  changes?: MetaChangeItem[];
}

export interface MetaWebhookPayload {
  object?: string;
  entry?: MetaEntry[];
}

@Injectable()
export class MetaWebhookAdapter {
  /**
   * Normalizes Meta (Facebook, Instagram, and WhatsApp) webhook payloads into the common event shape.
   */
  fromMeta(body: MetaWebhookPayload): NormalizedWebhookEvent[] {
    if (!body || typeof body !== 'object') {
      return [];
    }

    if (body.object === 'whatsapp_business_account') {
      return this.fromWhatsApp(body);
    }

    if (body.object !== 'page' && body.object !== 'instagram') {
      return [];
    }

    const platform = body.object === 'page' ? 'facebook' : 'instagram';
    const out: NormalizedWebhookEvent[] = [];

    for (const entry of body.entry ?? []) {
      const accountId = String(entry.id ?? '');

      for (const m of entry.messaging ?? []) {
        if (!m.message || m.message.is_echo || !m.message.mid) {
          continue;
        }

        out.push({
          id: `${platform}:${m.message.mid}`,
          platform,
          type: 'message',
          accountId,
          from: {
            id: String(m.sender?.id ?? ''),
            name: null,
          },
          text: m.message.text ?? '[attachment]',
          at: typeof m.timestamp === 'number' ? m.timestamp : Date.now(),
        });
      }

      for (const change of entry.changes ?? []) {
        const value = change.value ?? {};
        const isFacebookComment =
          change.field === 'feed' &&
          value.item === 'comment' &&
          value.verb === 'add';
        const isInstagramComment = change.field === 'comments';

        if (!isFacebookComment && !isInstagramComment) {
          continue;
        }

        if (value.from?.id && value.from.id === entry.id) {
          continue;
        }

        const commentId = value.comment_id ?? value.id;
        if (!commentId) {
          continue;
        }

        const rawTime =
          typeof entry.time === 'number' ? entry.time : Date.now();
        const at = rawTime < 1e12 ? rawTime * 1000 : rawTime;

        out.push({
          id: `${platform}:${commentId}`,
          platform,
          type: 'comment',
          accountId,
          from: {
            id: String(value.from?.id ?? ''),
            name: value.from?.name ?? value.from?.username ?? null,
          },
          text: value.message ?? value.text ?? '',
          at,
        });
      }
    }

    return out;
  }

  private fromWhatsApp(body: MetaWebhookPayload): NormalizedWebhookEvent[] {
    const out: NormalizedWebhookEvent[] = [];

    for (const entry of body.entry ?? []) {
      for (const { value } of entry.changes ?? []) {
        const phoneNumberId = value?.metadata?.phone_number_id;
        if (!phoneNumberId) {
          continue;
        }

        for (const message of value?.messages ?? []) {
          if (!message.id || !message.from) {
            continue;
          }

          const contact = value.contacts?.find((c) => c.wa_id === message.from);
          const timestampSec = Number(message.timestamp);

          out.push({
            id: `whatsapp:${message.id}`,
            platform: 'whatsapp',
            type: 'message',
            accountId: String(phoneNumberId),
            from: {
              id: String(message.from),
              name: contact?.profile?.name ?? null,
            },
            text: message.text?.body ?? `[${message.type ?? 'attachment'}]`,
            at: Number.isFinite(timestampSec)
              ? timestampSec * 1000
              : Date.now(),
          });
        }
      }
    }

    return out;
  }
}
