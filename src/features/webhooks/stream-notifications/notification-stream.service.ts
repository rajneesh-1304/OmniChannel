import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { EntityManager } from '@mikro-orm/core';
import type { Response } from 'express';
import { Notification } from '../../../domain/notification/notification';
import {
  NormalizedWebhookEvent,
  WebhookEventType,
  WebhookPlatform,
} from '../../../domain/webhooks/normalized-webhook-event';

export interface UserScopedStreamEvent {
  userId: number;
  event: NormalizedWebhookEvent;
}

const HEARTBEAT_INTERVAL_MS = 25_000;

@Injectable()
export class NotificationStreamService implements OnModuleDestroy {
  private readonly clientsByUserId = new Map<number, Set<Response>>();
  private readonly heartbeatTimer: NodeJS.Timeout;

  constructor(private readonly em: EntityManager) {
    this.heartbeatTimer = setInterval(() => {
      this.broadcastHeartbeat();
    }, HEARTBEAT_INTERVAL_MS);
    this.heartbeatTimer.unref();
  }

  /**
   * Registers an SSE response stream scoped to an authenticated user and returns an unsubscribe callback.
   */
  subscribe(userId: number, res: Response): () => void {
    let userClients = this.clientsByUserId.get(userId);
    if (!userClients) {
      userClients = new Set<Response>();
      this.clientsByUserId.set(userId, userClients);
    }
    userClients.add(res);

    return () => {
      const activeClients = this.clientsByUserId.get(userId);
      if (!activeClients) {
        return;
      }
      activeClients.delete(res);
      if (activeClients.size === 0) {
        this.clientsByUserId.delete(userId);
      }
    };
  }

  /**
   * Pushes newly persisted webhook events only to SSE clients belonging to the owning user.
   */
  publish(items: UserScopedStreamEvent[]): void {
    for (const { userId, event } of items) {
      const userClients = this.clientsByUserId.get(userId);
      if (!userClients || userClients.size === 0) {
        continue;
      }

      const payload = `data: ${JSON.stringify(event)}\n\n`;
      this.writeToSubscribers(userId, userClients, payload);
    }
  }

  /**
   * Fetches the most recent persisted notifications for a specific user formatted for SSE replay.
   */
  async getRecentEvents(
    userId: number,
    limit = 100,
  ): Promise<NormalizedWebhookEvent[]> {
    const notifications = await this.em.find(
      Notification,
      { userId },
      { orderBy: [{ receivedAt: 'DESC' }, { id: 'DESC' }], limit },
    );

    return [...notifications].reverse().map((n) => ({
      id: n.uuid,
      platform: (n.uuid.split(':')[0] || 'facebook') as WebhookPlatform,
      type: (n.notificationType || 'message') as WebhookEventType,
      accountId: n.connectedAccountId,
      from: {
        id: n.senderIdentifier,
        name: n.senderName || null,
      },
      text: n.content,
      at: n.receivedAt.getTime(),
    }));
  }

  onModuleDestroy(): void {
    clearInterval(this.heartbeatTimer);
    for (const userClients of this.clientsByUserId.values()) {
      for (const client of userClients) {
        if (!client.writableEnded) {
          client.end();
        }
      }
    }
    this.clientsByUserId.clear();
  }

  private broadcastHeartbeat(): void {
    for (const [userId, userClients] of this.clientsByUserId.entries()) {
      this.writeToSubscribers(userId, userClients, ': keepalive\n\n');
    }
  }

  private writeToSubscribers(
    userId: number,
    userClients: Set<Response>,
    chunk: string,
  ): void {
    for (const client of userClients) {
      if (client.destroyed || client.writableEnded) {
        userClients.delete(client);
        continue;
      }

      try {
        client.write(chunk);
      } catch {
        userClients.delete(client);
      }
    }

    if (userClients.size === 0) {
      this.clientsByUserId.delete(userId);
    }
  }
}
