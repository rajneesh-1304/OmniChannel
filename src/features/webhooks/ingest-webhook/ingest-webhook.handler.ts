import { Injectable, Logger } from '@nestjs/common';
import { EntityManager } from '@mikro-orm/core';
import { ConnectedAccount } from '../../../domain/connected-accounts/connected-accounts';
import { Provider } from '../../../domain/connected-accounts/enum/provider';
import { Notification } from '../../../domain/notification/notification';
import { NormalizedWebhookEvent } from '../../../domain/webhooks/normalized-webhook-event';
import { isUniqueConstraintError } from '../../../infrastructure/database/database-error.util';
import {
  NotificationStreamService,
  UserScopedStreamEvent,
} from '../stream-notifications/notification-stream.service';
import { IngestWebhookEventsCommand } from './ingest-webhook.command';

const MAX_VARCHAR = 255;

function clamp(value: string, max = MAX_VARCHAR): string {
  return value.length > max ? value.slice(0, max) : value;
}

@Injectable()
export class IngestWebhookEventsHandler {
  private readonly logger = new Logger(IngestWebhookEventsHandler.name);

  constructor(
    private readonly em: EntityManager,
    private readonly streamService: NotificationStreamService,
  ) {}

  /**
   * Deduplicates normalized webhook events, persists notifications for matching connected accounts,
   * and broadcasts them to the owning user's active SSE subscribers.
   */
  async handle(
    command: IngestWebhookEventsCommand,
  ): Promise<NormalizedWebhookEvent[]> {
    const incoming = command.events;
    if (incoming.length === 0) {
      return [];
    }

    const uniqueBatch: NormalizedWebhookEvent[] = [];
    const seenInBatch = new Set<string>();
    for (const event of incoming) {
      if (seenInBatch.has(event.id)) {
        continue;
      }
      seenInBatch.add(event.id);
      uniqueBatch.push(event);
    }

    const existingNotifications = await this.em.find(Notification, {
      uuid: { $in: uniqueBatch.map((e) => e.id) },
    });
    const existingIds = new Set(existingNotifications.map((n) => n.uuid));

    const newEvents = uniqueBatch.filter((e) => !existingIds.has(e.id));
    if (newEvents.length === 0) {
      return [];
    }

    const accountRefs = Array.from(new Set(newEvents.map((e) => e.accountId)));
    const accounts = await this.em.find(ConnectedAccount, {
      $or: [
        { providerAccountId: { $in: accountRefs } },
        { uuid: { $in: accountRefs } },
        { accountEmail: { $in: accountRefs } },
      ],
    });

    const accountsByProviderAndRef = new Map<string, ConnectedAccount>();
    for (const account of accounts) {
      accountsByProviderAndRef.set(
        `${account.provider}:${account.providerAccountId}`,
        account,
      );
      accountsByProviderAndRef.set(
        `${account.provider}:${account.uuid}`,
        account,
      );
      if (account.accountEmail) {
        accountsByProviderAndRef.set(
          `${account.provider}:${account.accountEmail.toLowerCase()}`,
          account,
        );
      }
    }

    const now = new Date();
    const pending: Array<{
      event: NormalizedWebhookEvent;
      account: ConnectedAccount;
      notification: Notification;
      streamItem: UserScopedStreamEvent;
    }> = [];

    for (const event of newEvents) {
      const account = accountsByProviderAndRef.get(
        `${event.platform}:${event.accountId}`,
      );

      if (!account) {
        this.logger.warn(
          `Skipping webhook event ${event.id}: no connected account found for provider=${event.platform} ref=${event.accountId}`,
        );
        continue;
      }

      if (account.provider === Provider.TELEGRAM && !event.accountId) {
        continue;
      }

      const notification = this.buildNotification(event, account);
      account.lastSyncedAt = now;

      pending.push({
        event,
        account,
        notification,
        streamItem: {
          userId: account.userId,
          event: {
            ...event,
            accountId: account.uuid,
          },
        },
      });
    }

    if (pending.length === 0) {
      return [];
    }

    try {
      for (const entry of pending) {
        this.em.persist(entry.notification);
      }
      await this.em.flush();

      const persistedEvents = pending.map((p) => p.event);
      this.streamService.publish(pending.map((p) => p.streamItem));
      return persistedEvents;
    } catch (error) {
      if (!isUniqueConstraintError(error)) {
        throw error;
      }

      return this.persistIndividuallyOnConflict(pending, now);
    }
  }

  private async persistIndividuallyOnConflict(
    pending: Array<{
      event: NormalizedWebhookEvent;
      account: ConnectedAccount;
      streamItem: UserScopedStreamEvent;
    }>,
    now: Date,
  ): Promise<NormalizedWebhookEvent[]> {
    const persistedEvents: NormalizedWebhookEvent[] = [];
    const streamItems: UserScopedStreamEvent[] = [];

    for (const entry of pending) {
      const forkedEm = this.em.fork();
      try {
        const notification = this.buildNotification(entry.event, entry.account);
        forkedEm.persist(notification);
        const managedAccount = await forkedEm.findOne(ConnectedAccount, {
          uuid: entry.account.uuid,
        });
        if (managedAccount) {
          managedAccount.lastSyncedAt = now;
        }
        await forkedEm.flush();
        persistedEvents.push(entry.event);
        streamItems.push(entry.streamItem);
      } catch (innerError) {
        if (isUniqueConstraintError(innerError)) {
          this.logger.debug(
            `Duplicate webhook event ${entry.event.id} already persisted concurrently`,
          );
          continue;
        }
        throw innerError;
      }
    }

    if (streamItems.length > 0) {
      this.streamService.publish(streamItems);
    }

    return persistedEvents;
  }

  private buildNotification(
    event: NormalizedWebhookEvent,
    account: ConnectedAccount,
  ): Notification {
    const notification = new Notification();
    notification.uuid = clamp(event.id);
    notification.userId = account.userId;
    notification.connectedAccountId = account.uuid;
    notification.title = clamp(`${event.platform} ${event.type}`);
    notification.content = event.text;
    notification.senderName = clamp(event.from.name ?? event.from.id);
    notification.senderIdentifier = clamp(event.from.id);
    notification.notificationType = clamp(event.type);
    notification.isRead = false;
    notification.receivedAt = new Date(event.at);
    return notification;
  }
}
