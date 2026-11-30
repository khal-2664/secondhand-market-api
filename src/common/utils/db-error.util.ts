import { QueryFailedError } from 'typeorm';
import { PG_UNIQUE_VIOLATION } from '../constants/postgres-error-codes';

export function isUniqueViolation(err: unknown): boolean {
  return (
    err instanceof QueryFailedError &&
    (err.driverError as { code?: string } | undefined)?.code ===
      PG_UNIQUE_VIOLATION
  );
}
