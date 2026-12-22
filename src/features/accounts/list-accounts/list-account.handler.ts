import { BadRequestException, Injectable } from '@nestjs/common';
import { EntityManager, FilterQuery } from '@mikro-orm/core';
import { ConnectedAccount } from '../../../domain/connected-accounts/connected-accounts';
import { AccountStatus } from '../../../domain/connected-accounts/enum/account-status';
import { Provider } from '../../../domain/connected-accounts/enum/provider';
import { ListAccountQuery } from './list-account.query';

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

export interface ConnectedAccountItem {
  uuid: string;
  userId: number;
  provider: Provider;
  providerAccountId: string;
  accountName: string;
  accountEmail: string;
  status: string;
  lastSyncedAt: Date | null;
  createdAt: Date;
  updatedAt: Date | null;
}

export interface ListAccountsResult {
  data: ConnectedAccountItem[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

@Injectable()
export class ListAccountHandler {
  constructor(private readonly em: EntityManager) {}

  /**
   * Lists connected accounts matching optional filter and pagination parameters.
   */
  async handle(query: ListAccountQuery): Promise<ListAccountsResult> {
    const { where, page, limit } = this.buildFiltersAndPagination(query);

    const [accounts, total] = await this.em.findAndCount(
      ConnectedAccount,
      where,
      {
        orderBy: { createdAt: 'DESC' },
        limit,
        offset: (page - 1) * limit,
      },
    );

    return {
      data: accounts.map((account) => this.toItem(account)),
      meta: {
        total,
        page,
        limit,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }

  private buildFiltersAndPagination(query: ListAccountQuery): {
    where: FilterQuery<ConnectedAccount>;
    page: number;
    limit: number;
  } {
    const where: FilterQuery<ConnectedAccount> = {};

    if (query.userId !== undefined) {
      if (!Number.isInteger(query.userId) || query.userId <= 0) {
        throw new BadRequestException('userId must be a positive integer');
      }
      where.userId = query.userId;
    }

    if (query.provider !== undefined) {
      if (!Object.values(Provider).includes(query.provider)) {
        throw new BadRequestException(
          `Invalid provider. Allowed values: ${Object.values(Provider).join(', ')}`,
        );
      }
      where.provider = query.provider;
    }

    if (query.status !== undefined) {
      if (!Object.values(AccountStatus).includes(query.status)) {
        throw new BadRequestException(
          `Invalid status. Allowed values: ${Object.values(AccountStatus).join(', ')}`,
        );
      }
      where.status = query.status;
    }

    if (query.search) {
      const pattern = `%${query.search}%`;
      where.$or = [
        { accountName: { $ilike: pattern } },
        { accountEmail: { $ilike: pattern } },
      ];
    }

    const page = query.page ?? DEFAULT_PAGE;
    if (!Number.isInteger(page) || page < 1) {
      throw new BadRequestException('page must be an integer >= 1');
    }

    const limit = query.limit ?? DEFAULT_LIMIT;
    if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT) {
      throw new BadRequestException(
        `limit must be an integer between 1 and ${MAX_LIMIT}`,
      );
    }

    return { where, page, limit };
  }

  private toItem(account: ConnectedAccount): ConnectedAccountItem {
    return {
      uuid: account.uuid,
      userId: account.userId,
      provider: account.provider,
      providerAccountId: account.providerAccountId,
      accountName: account.accountName,
      accountEmail: account.accountEmail,
      status: account.status,
      lastSyncedAt: account.lastSyncedAt ?? null,
      createdAt: account.createdAt,
      updatedAt: account.updatedAt ?? null,
    };
  }
}
