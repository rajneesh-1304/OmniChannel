import { BadRequestException, ConflictException } from '@nestjs/common';

let uuidCounter = 0;
jest.mock('uuid', () => ({
  v4: () =>
    `00000000-0000-4000-8000-${String(++uuidCounter).padStart(12, '0')}`,
}));
jest.mock('@mikro-orm/core', () => ({
  EntityManager: class EntityManager {},
}));
import { EntityManager } from '@mikro-orm/core';
import { ConnectedAccount } from '../../../domain/connected-accounts/connected-accounts';
import { AccountStatus } from '../../../domain/connected-accounts/enum/account-status';
import { Provider } from '../../../domain/connected-accounts/enum/provider';
import { AddAccountCommand } from './add-account.command';
import { AddAccountHandler } from './add-account.handler';

describe('AddAccountHandler', () => {
  const makeEmMock = () =>
    ({
      findOne: jest.fn(),
      persist: jest.fn(),
      flush: jest.fn().mockResolvedValue(undefined),
    }) as unknown as EntityManager & {
      findOne: jest.Mock;
      persist: jest.Mock;
      flush: jest.Mock;
    };

  it('creates a new connected account and defaults status to connected', async () => {
    const em = makeEmMock();
    em.findOne.mockResolvedValue(null);
    const handler = new AddAccountHandler(em);

    const command = new AddAccountCommand({
      userId: 1,
      provider: 'whatsapp' as Provider,
      providerAccountId: 'phone_123',
      accountName: 'Support WA',
    });

    const result = await handler.handle(command);

    expect(em.persist).toHaveBeenCalledTimes(1);
    expect(em.flush).toHaveBeenCalledTimes(1);
    expect(result.userId).toBe(1);
    expect(result.provider).toBe(Provider.WHATSAPP);
    expect(result.providerAccountId).toBe('phone_123');
    expect(result.accountName).toBe('Support WA');
    expect(result.accountEmail).toBe('');
    expect(result.status).toBe(AccountStatus.CONNECTED);
    expect(result.lastSyncedAt).toBeInstanceOf(Date);
    expect(result.uuid).toBeDefined();
  });

  it('throws ConflictException when providerAccountId is already connected', async () => {
    const em = makeEmMock();
    const existing = new ConnectedAccount();
    existing.userId = 1;
    existing.provider = Provider.INSTAGRAM;
    existing.providerAccountId = 'ig_1';
    existing.status = AccountStatus.CONNECTED;
    em.findOne.mockResolvedValue(existing);

    const handler = new AddAccountHandler(em);

    await expect(
      handler.handle(
        new AddAccountCommand({
          userId: 1,
          provider: Provider.INSTAGRAM,
          providerAccountId: 'ig_1',
          accountName: 'IG Brand',
        }),
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('reconnects an existing disconnected account for the same user and provider', async () => {
    const em = makeEmMock();
    const existing = new ConnectedAccount();
    existing.userId = 2;
    existing.provider = Provider.FACEBOOK;
    existing.providerAccountId = 'page_99';
    existing.accountName = 'Old Name';
    existing.accountEmail = '';
    existing.status = AccountStatus.DISCONNECTED;
    em.findOne.mockResolvedValue(existing);

    const handler = new AddAccountHandler(em);
    const result = await handler.handle(
      new AddAccountCommand({
        userId: 2,
        provider: Provider.FACEBOOK,
        providerAccountId: 'page_99',
        accountName: 'New Page Name',
      }),
    );

    expect(em.persist).not.toHaveBeenCalled();
    expect(em.flush).toHaveBeenCalledTimes(1);
    expect(result.accountName).toBe('New Page Name');
    expect(result.status).toBe(AccountStatus.CONNECTED);
  });

  it('validates required fields and provider enum', async () => {
    const em = makeEmMock();
    const handler = new AddAccountHandler(em);

    await expect(
      handler.handle(
        new AddAccountCommand({
          userId: 0,
          provider: Provider.TELEGRAM,
          providerAccountId: 'bot',
          accountName: 'Bot',
        }),
      ),
    ).rejects.toThrow(BadRequestException);

    await expect(
      handler.handle(
        new AddAccountCommand({
          userId: 1,
          provider: 'unknown' as Provider,
          providerAccountId: '123',
          accountName: 'Test',
        }),
      ),
    ).rejects.toThrow(BadRequestException);

    await expect(
      handler.handle(
        new AddAccountCommand({
          userId: 1,
          provider: Provider.GMAIL,
          providerAccountId: 'gmail_1',
          accountName: 'Gmail',
        }),
      ),
    ).rejects.toThrow(BadRequestException);
  });
});
