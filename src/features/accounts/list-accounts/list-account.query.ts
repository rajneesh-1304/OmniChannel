import { AccountStatus } from '../../../domain/connected-accounts/enum/account-status';
import { Provider } from '../../../domain/connected-accounts/enum/provider';

export class ListAccountQuery {
  userId?: number;
  provider?: Provider;
  status?: AccountStatus;
  search?: string;
  page?: number;
  limit?: number;

  constructor(params: Partial<ListAccountQuery> = {}) {
    if (params.userId !== undefined && params.userId !== ('' as unknown)) {
      this.userId = Number(params.userId);
    }

    if (params.provider !== undefined && params.provider !== ('' as unknown)) {
      this.provider = params.provider;
    }

    if (params.status !== undefined && params.status !== ('' as unknown)) {
      this.status = params.status;
    }

    if (typeof params.search === 'string') {
      const trimmed = params.search.trim();
      if (trimmed.length > 0) {
        this.search = trimmed;
      }
    }

    if (params.page !== undefined && params.page !== ('' as unknown)) {
      this.page = Number(params.page);
    }

    if (params.limit !== undefined && params.limit !== ('' as unknown)) {
      this.limit = Number(params.limit);
    }
  }
}
