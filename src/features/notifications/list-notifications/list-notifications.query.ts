const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

export class ListNotificationsQuery {
  userId: number;
  limit: number;
  before?: string;

  constructor(params: { userId: number; limit?: unknown; before?: unknown }) {
    this.userId = params.userId;

    const rawLimit = Number(params.limit);
    this.limit =
      Number.isFinite(rawLimit) && rawLimit > 0
        ? Math.min(Math.max(Math.trunc(rawLimit), 1), MAX_LIMIT)
        : DEFAULT_LIMIT;

    if (typeof params.before === 'string') {
      const trimmed = params.before.trim();
      if (trimmed.length > 0) {
        this.before = trimmed;
      }
    }
  }
}
