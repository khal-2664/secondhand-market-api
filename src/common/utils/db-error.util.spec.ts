import { QueryFailedError } from 'typeorm';
import { PG_UNIQUE_VIOLATION } from '../constants/postgres-error-codes';
import { isUniqueViolation } from './db-error.util';

describe('db-error.util', () => {
  const queryError = (code: string) =>
    new QueryFailedError('INSERT', [], Object.assign(new Error(), { code }));

  it('nhận ra lỗi trùng unique của Postgres', () => {
    expect(isUniqueViolation(queryError(PG_UNIQUE_VIOLATION))).toBe(true);
  });

  it('lỗi khác không phải trùng unique', () => {
    expect(isUniqueViolation(queryError('23503'))).toBe(false);
    expect(isUniqueViolation(new Error('x'))).toBe(false);
  });
});
