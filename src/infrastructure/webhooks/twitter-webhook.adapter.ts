import { Injectable } from '@nestjs/common';
import { NormalizedWebhookEvent } from '../../domain/webhooks/normalized-webhook-event';

interface TwitterUser {
  id?: string;
  name?: string;
  screen_name?: string;
}

interface TwitterDirectMessageEvent {
  type?: string;
  id?: string;
  created_timestamp?: string | number;
  message_create?: {
    sender_id?: string;
    message_data?: {
      text?: string;
    };
  };
}

interface TwitterTweetEvent {
  id_str?: string;
  text?: string;
  full_text?: string;
  timestamp_ms?: string | number;
  created_at?: string;
  user?: {
    id_str?: string;
    name?: string;
    screen_name?: string;
  };
}

export interface TwitterWebhookPayload {
  for_user_id?: string;
  users?: Record<string, TwitterUser>;
  direct_message_events?: TwitterDirectMessageEvent[];
  tweet_create_events?: TwitterTweetEvent[];
}

@Injectable()
export class TwitterWebhookAdapter {
  /**
   * Normalizes X/Twitter Account Activity API DM and mention/tweet webhook payloads into the common event shape.
   */
  fromTwitter(payload: TwitterWebhookPayload): NormalizedWebhookEvent[] {
    if (!payload || typeof payload !== 'object' || !payload.for_user_id) {
      return [];
    }

    const accountId = String(payload.for_user_id);
    const out: NormalizedWebhookEvent[] = [];

    for (const dm of payload.direct_message_events ?? []) {
      if (dm.type !== 'message_create' || !dm.id) {
        continue;
      }

      const senderId = dm.message_create?.sender_id;
      if (!senderId || senderId === accountId) {
        continue;
      }

      const user = payload.users?.[senderId];
      const timestamp = Number(dm.created_timestamp);

      out.push({
        id: `twitter:dm:${dm.id}`,
        platform: 'twitter',
        type: 'message',
        accountId,
        from: {
          id: String(senderId),
          name: user?.name ?? user?.screen_name ?? null,
        },
        text: dm.message_create?.message_data?.text ?? '[attachment]',
        at: Number.isFinite(timestamp) ? timestamp : Date.now(),
      });
    }

    for (const tweet of payload.tweet_create_events ?? []) {
      if (!tweet.id_str) {
        continue;
      }

      const senderId = tweet.user?.id_str;
      if (!senderId || senderId === accountId) {
        continue;
      }

      const tsMs = Number(tweet.timestamp_ms);
      const parsedCreated = tweet.created_at
        ? Date.parse(tweet.created_at)
        : NaN;
      const at = Number.isFinite(tsMs)
        ? tsMs
        : Number.isFinite(parsedCreated)
          ? parsedCreated
          : Date.now();

      out.push({
        id: `twitter:tweet:${tweet.id_str}`,
        platform: 'twitter',
        type: 'mention',
        accountId,
        from: {
          id: String(senderId),
          name: tweet.user?.name ?? tweet.user?.screen_name ?? null,
        },
        text: tweet.full_text ?? tweet.text ?? '',
        at,
      });
    }

    return out;
  }
}
