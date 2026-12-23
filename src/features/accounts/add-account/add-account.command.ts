import { AccountStatus } from '../../../domain/connected-accounts/enum/account-status';
import { Provider } from '../../../domain/connected-accounts/enum/provider';

export class AddAccountCommand {
  userId?: number;
  provider?: Provider;
  providerAccountId?: string;
  accountName?: string;
  accountEmail?: string;
  status?: AccountStatus;

  constructor(params: Partial<AddAccountCommand> = {}) {
    if (params.userId !== undefined && params.userId !== ('' as unknown)) {
      this.userId = Number(params.userId);
    }

    if (typeof params.provider === 'string') {
      const normalized = params.provider.trim().toLowerCase();
      if (normalized.length > 0) {
        this.provider = normalized as Provider;
      }
    }

    if (typeof params.providerAccountId === 'string') {
      this.providerAccountId = params.providerAccountId.trim();
    }

    if (typeof params.accountName === 'string') {
      this.accountName = params.accountName.trim();
    }

    if (typeof params.accountEmail === 'string') {
      this.accountEmail = params.accountEmail.trim().toLowerCase();
    }

    if (typeof params.status === 'string') {
      const normalized = params.status.trim().toLowerCase();
      if (normalized.length > 0) {
        this.status = normalized as AccountStatus;
      }
    }
  }
}
