import { QueryFailedError } from 'typeorm';
import { PG_UNIQUE_VIOLATION } from '../constants/postgres-error-codes';

function driverError(
  err: unknown,
): { code?: string; constraint?: string } | undefined {
  if (!(err instanceof QueryFailedError)) {
    return undefined;
  }
  return err.driverError as { code?: string; constraint?: string } | undefined;
}

export function isUniqueViolation(err: unknown): boolean {
  return driverError(err)?.code === PG_UNIQUE_VIOLATION;
}

export function uniqueViolationConstraint(err: unknown): string | undefined {
  if (!isUniqueViolation(err)) {
    return undefined;
  }
  return driverError(err)?.constraint;
}
