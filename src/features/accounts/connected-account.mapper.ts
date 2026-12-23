import { ConnectedAccount } from '../../domain/connected-accounts/connected-accounts';
import { Provider } from '../../domain/connected-accounts/enum/provider';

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

/**
 * Maps a ConnectedAccount domain entity to its API response representation.
 */
export function toConnectedAccountItem(
  account: ConnectedAccount,
): ConnectedAccountItem {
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
