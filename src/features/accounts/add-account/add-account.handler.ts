import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { EntityManager } from '@mikro-orm/core';
import { ConnectedAccount } from '../../../domain/connected-accounts/connected-accounts';
import { AccountStatus } from '../../../domain/connected-accounts/enum/account-status';
import { Provider } from '../../../domain/connected-accounts/enum/provider';
import { isUniqueConstraintError } from '../../../infrastructure/database/database-error.util';
import {
  ConnectedAccountItem,
  toConnectedAccountItem,
} from '../connected-account.mapper';
import { AddAccountCommand } from './add-account.command';

const MAX_FIELD_LENGTH = 255;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

@Injectable()
export class AddAccountHandler {
  constructor(private readonly em: EntityManager) {}

  /**
   * Validates and registers a connected channel account for a user.
   */
  async handle(command: AddAccountCommand): Promise<ConnectedAccountItem> {
    const validated = this.validate(command);

    const existing = await this.em.findOne(ConnectedAccount, {
      provider: validated.provider,
      providerAccountId: validated.providerAccountId,
    });

    if (existing) {
      const canReconnect =
        existing.userId === validated.userId &&
        existing.provider === validated.provider &&
        existing.status !== AccountStatus.CONNECTED;

      if (!canReconnect) {
        throw new ConflictException(
          `Account with providerAccountId "${validated.providerAccountId}" is already connected`,
        );
      }

      existing.accountName = validated.accountName;
      existing.accountEmail = validated.accountEmail;
      existing.status = validated.status;
      existing.lastSyncedAt =
        validated.status === AccountStatus.CONNECTED
          ? new Date()
          : existing.lastSyncedAt;

      await this.em.flush();
      return toConnectedAccountItem(existing);
    }

    const account = new ConnectedAccount();
    account.userId = validated.userId;
    account.provider = validated.provider;
    account.providerAccountId = validated.providerAccountId;
    account.accountName = validated.accountName;
    account.accountEmail = validated.accountEmail;
    account.status = validated.status;
    if (validated.status === AccountStatus.CONNECTED) {
      account.lastSyncedAt = new Date();
    }

    this.em.persist(account);
    try {
      await this.em.flush();
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictException(
          `Account with providerAccountId "${validated.providerAccountId}" is already connected`,
        );
      }
      throw error;
    }

    return toConnectedAccountItem(account);
  }

  private validate(command: AddAccountCommand): {
    userId: number;
    provider: Provider;
    providerAccountId: string;
    accountName: string;
    accountEmail: string;
    status: AccountStatus;
  } {
    if (
      command.userId === undefined ||
      !Number.isInteger(command.userId) ||
      command.userId <= 0
    ) {
      throw new BadRequestException('userId must be a positive integer');
    }

    if (
      command.provider === undefined ||
      !Object.values(Provider).includes(command.provider)
    ) {
      throw new BadRequestException(
        `Invalid provider. Allowed values: ${Object.values(Provider).join(', ')}`,
      );
    }

    if (
      !command.providerAccountId ||
      command.providerAccountId.length > MAX_FIELD_LENGTH
    ) {
      throw new BadRequestException(
        `providerAccountId is required and must be at most ${MAX_FIELD_LENGTH} characters`,
      );
    }

    if (!command.accountName || command.accountName.length > MAX_FIELD_LENGTH) {
      throw new BadRequestException(
        `accountName is required and must be at most ${MAX_FIELD_LENGTH} characters`,
      );
    }

    const accountEmail = command.accountEmail ?? '';
    if (command.provider === Provider.GMAIL && !accountEmail) {
      throw new BadRequestException(
        'accountEmail is required for gmail provider',
      );
    }
    if (
      accountEmail &&
      (accountEmail.length > MAX_FIELD_LENGTH ||
        !EMAIL_REGEX.test(accountEmail))
    ) {
      throw new BadRequestException('accountEmail must be a valid email');
    }

    const status = command.status ?? AccountStatus.CONNECTED;
    if (!Object.values(AccountStatus).includes(status)) {
      throw new BadRequestException(
        `Invalid status. Allowed values: ${Object.values(AccountStatus).join(', ')}`,
      );
    }

    return {
      userId: command.userId,
      provider: command.provider,
      providerAccountId: command.providerAccountId,
      accountName: command.accountName,
      accountEmail,
      status,
    };
  }
}
