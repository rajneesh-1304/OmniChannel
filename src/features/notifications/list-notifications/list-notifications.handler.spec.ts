let uuidCounter = 0;
jest.mock('uuid', () => ({
  v4: () =>
    `00000000-0000-4000-8000-${String(++uuidCounter).padStart(12, '0')}`,
}));
jest.mock('@mikro-orm/core', () => ({
  EntityManager: class EntityManager {},
}));

import { BadRequestException } from '@nestjs/common';
import { EntityManager } from '@mikro-orm/core';
import { ConnectedAccount } from '../../../domain/connected-accounts/connected-accounts';
import { Provider } from '../../../domain/connected-accounts/enum/provider';
import { Notification } from '../../../domain/notification/notification';
import { ListNotificationsHandler } from './list-notifications.handler';
import { ListNotificationsQuery } from './list-notifications.query';

describe('ListNotificationsHandler', () => {
  it('lists notifications scoped to the session user with provider lookup and nextBefore cursor', async () => {
    const account = new ConnectedAccount();
    account.userId = 5;
    account.provider = Provider.WHATSAPP;
    account.uuid = 'acc-uuid-1';

    const n1 = new Notification();
    n1.id = 'notif-1';
    n1.uuid = 'whatsapp:m1';
    n1.userId = 5;
    n1.connectedAccountId = 'acc-uuid-1';
    n1.title = 'whatsapp message';
    n1.content = 'Hello';
    n1.senderName = 'Bob';
    n1.senderIdentifier = '1555';
    n1.notificationType = 'message';
    n1.isRead = false;
    n1.receivedAt = new Date(1700000002000);
    n1.createdAt = new Date(1700000002000);

    const n2 = new Notification();
    n2.id = 'notif-2';
    n2.uuid = 'whatsapp:m2';
    n2.userId = 5;
    n2.connectedAccountId = 'acc-uuid-1';
    n2.title = 'whatsapp message';
    n2.content = 'Older';
    n2.senderName = 'Bob';
    n2.senderIdentifier = '1555';
    n2.notificationType = 'message';
    n2.isRead = false;
    n2.receivedAt = new Date(1700000001000);
    n2.createdAt = new Date(1700000001000);

    const em = {
      findOne: jest.fn(),
      find: jest.fn().mockImplementation(async (entity) => {
        if (entity === Notification) {
          return [n1, n2];
        }
        if (entity === ConnectedAccount) {
          return [account];
        }
        return [];
      }),
    } as unknown as EntityManager;

    const handler = new ListNotificationsHandler(em);
    const result = await handler.handle(
      new ListNotificationsQuery({ userId: 5, limit: 2 }),
    );

    expect(result.items).toHaveLength(2);
    expect(result.items[0].provider).toBe(Provider.WHATSAPP);
    expect(result.items[0].body).toBe('Hello');
    expect(result.nextBefore).toBe('notif-2');
  });

  it('rejects non-UUID before cursors with BadRequestException', async () => {
    const em = {
      findOne: jest.fn(),
      find: jest.fn(),
    } as unknown as EntityManager;

    const handler = new ListNotificationsHandler(em);

    await expect(
      handler.handle(
        new ListNotificationsQuery({ userId: 5, before: 'not-a-uuid' }),
      ),
    ).rejects.toThrow(BadRequestException);
    expect(em.findOne).not.toHaveBeenCalled();
  });
});
