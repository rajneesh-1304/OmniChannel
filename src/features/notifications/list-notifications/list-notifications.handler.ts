import { BadRequestException, Injectable } from '@nestjs/common';
import { EntityManager, FilterQuery } from '@mikro-orm/core';
import { ConnectedAccount } from '../../../domain/connected-accounts/connected-accounts';
import { Notification } from '../../../domain/notification/notification';
import { ListNotificationsQuery } from './list-notifications.query';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface NotificationItem {
  id: string;
  externalId: string;
  provider: string | null;
  connectedAccountId: string;
  title: string;
  senderName: string;
  senderIdentifier: string;
  body: string;
  notificationType: string;
  isRead: boolean;
  receivedAt: Date;
  createdAt: Date;
}

export interface ListNotificationsResult {
  items: NotificationItem[];
  nextBefore: string | null;
}

@Injectable()
export class ListNotificationsHandler {
  constructor(private readonly em: EntityManager) {}

  /**
   * Lists notifications belonging to the authenticated user using cursor pagination.
   */
  async handle(
    query: ListNotificationsQuery,
  ): Promise<ListNotificationsResult> {
    const where: FilterQuery<Notification> = { userId: query.userId };

    if (query.before) {
      if (!UUID_REGEX.test(query.before)) {
        throw new BadRequestException('before must be a valid UUID');
      }

      const cursor = await this.em.findOne(Notification, {
        id: query.before,
        userId: query.userId,
      });

      if (!cursor) {
        return { items: [], nextBefore: null };
      }

      where.$or = [
        { receivedAt: { $lt: cursor.receivedAt } },
        { receivedAt: cursor.receivedAt, id: { $lt: cursor.id } },
      ];
    }

    const rows = await this.em.find(Notification, where, {
      orderBy: [{ receivedAt: 'DESC' }, { id: 'DESC' }],
      limit: query.limit,
    });

    const accountUuids = Array.from(
      new Set(rows.map((r) => r.connectedAccountId)),
    );
    const accounts =
      accountUuids.length > 0
        ? await this.em.find(ConnectedAccount, {
            uuid: { $in: accountUuids },
            userId: query.userId,
          })
        : [];

    const providerByAccountUuid = new Map<string, string>(
      accounts.map((a) => [a.uuid, a.provider]),
    );

    const items: NotificationItem[] = rows.map((row) => ({
      id: row.id,
      externalId: row.uuid,
      provider: providerByAccountUuid.get(row.connectedAccountId) ?? null,
      connectedAccountId: row.connectedAccountId,
      title: row.title,
      senderName: row.senderName,
      senderIdentifier: row.senderIdentifier,
      body: row.content,
      notificationType: row.notificationType,
      isRead: row.isRead,
      receivedAt: row.receivedAt,
      createdAt: row.createdAt,
    }));

    return {
      items,
      nextBefore:
        items.length === query.limit ? items[items.length - 1].id : null,
    };
  }
}
