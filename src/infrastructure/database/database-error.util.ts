/**
 * Returns true if the thrown database error represents a PostgreSQL unique constraint violation.
 */
export function isUniqueConstraintError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }

  const candidate = error as {
    name?: string;
    code?: string;
    cause?: { code?: string };
  };

  return (
    candidate.name === 'UniqueConstraintViolationException' ||
    candidate.code === '23505' ||
    candidate.cause?.code === '23505'
  );
}
