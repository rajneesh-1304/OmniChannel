import { Injectable } from '@nestjs/common';
import { NormalizedWebhookEvent } from '../../domain/webhooks/normalized-webhook-event';

export interface LinkedInWebhookEventItem {
  id?: string;
  eventId?: string;
  type?: string;
  notificationType?: string;
  organizationId?: string;
  organizationalEntity?: string;
  accountId?: string;
  owner?: string;
  actor?: string | { id?: string; name?: string };
  from?: { id?: string; name?: string };
  sender?: { id?: string; name?: string };
  text?: string;
  body?: string;
  message?: string | { text?: string };
  timestamp?: number;
  createdAt?: number | string;
  lastModifiedAt?: number;
}

export type LinkedInWebhookPayload =
  | LinkedInWebhookEventItem
  | LinkedInWebhookEventItem[]
  | {
      elements?: LinkedInWebhookEventItem[];
      events?: LinkedInWebhookEventItem[];
    };

@Injectable()
export class LinkedInWebhookAdapter {
  /**
   * Normalizes LinkedIn organization/messaging webhook notifications into the common event shape.
   */
  fromLinkedIn(payload: LinkedInWebhookPayload): NormalizedWebhookEvent[] {
    const items = this.extractItems(payload);
    const out: NormalizedWebhookEvent[] = [];

    for (const item of items) {
      const accountId =
        item.accountId ??
        item.organizationId ??
        item.organizationalEntity ??
        item.owner;

      if (!accountId) {
        continue;
      }

      const eventId = item.eventId ?? item.id;
      if (!eventId) {
        continue;
      }

      const senderObj =
        item.from ??
        item.sender ??
        (typeof item.actor === 'object' && item.actor !== null
          ? item.actor
          : typeof item.actor === 'string'
            ? { id: item.actor, name: null }
            : undefined);

      const senderId = String(senderObj?.id ?? 'unknown');
      if (senderId === accountId) {
        continue;
      }

      const text =
        (typeof item.message === 'string'
          ? item.message
          : item.message?.text) ??
        item.text ??
        item.body ??
        '[activity]';

      const rawType = (
        item.type ??
        item.notificationType ??
        'comment'
      ).toLowerCase();
      const type = rawType.includes('message') ? 'message' : 'comment';

      const at = this.resolveTimestamp(item);

      out.push({
        id: `linkedin:${eventId}`,
        platform: 'linkedin',
        type,
        accountId: String(accountId),
        from: {
          id: senderId,
          name: senderObj?.name ?? null,
        },
        text,
        at,
      });
    }

    return out;
  }

  private extractItems(
    payload: LinkedInWebhookPayload,
  ): LinkedInWebhookEventItem[] {
    if (!payload || typeof payload !== 'object') {
      return [];
    }
    if (Array.isArray(payload)) {
      return payload;
    }
    if ('elements' in payload && Array.isArray(payload.elements)) {
      return payload.elements;
    }
    if ('events' in payload && Array.isArray(payload.events)) {
      return payload.events;
    }
    return [payload as LinkedInWebhookEventItem];
  }

  private resolveTimestamp(item: LinkedInWebhookEventItem): number {
    if (typeof item.timestamp === 'number') {
      return item.timestamp < 1e12 ? item.timestamp * 1000 : item.timestamp;
    }
    if (typeof item.lastModifiedAt === 'number') {
      return item.lastModifiedAt < 1e12
        ? item.lastModifiedAt * 1000
        : item.lastModifiedAt;
    }
    if (typeof item.createdAt === 'number') {
      return item.createdAt < 1e12 ? item.createdAt * 1000 : item.createdAt;
    }
    if (typeof item.createdAt === 'string') {
      const parsed = Date.parse(item.createdAt);
      if (Number.isFinite(parsed)) {
        return parsed;
      }
    }
    return Date.now();
  }
}
