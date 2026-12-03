import { QueryFailedError } from 'typeorm';
import { PG_UNIQUE_VIOLATION } from '../constants/postgres-error-codes';
import { isUniqueViolation, uniqueViolationConstraint } from './db-error.util';

describe('db-error.util', () => {
  const queryError = (code: string, constraint?: string) =>
    new QueryFailedError(
      'INSERT',
      [],
      Object.assign(new Error(), { code, constraint }),
    );

  it('nhận ra lỗi trùng unique của Postgres', () => {
    expect(isUniqueViolation(queryError(PG_UNIQUE_VIOLATION))).toBe(true);
  });

  it('lỗi khác không phải trùng unique', () => {
    expect(isUniqueViolation(queryError('23503'))).toBe(false);
    expect(isUniqueViolation(new Error('x'))).toBe(false);
  });

  it('trả về tên ràng buộc khi trùng unique', () => {
    expect(
      uniqueViolationConstraint(queryError(PG_UNIQUE_VIOLATION, 'UQ_demo')),
    ).toBe('UQ_demo');
    expect(uniqueViolationConstraint(queryError('23503', 'UQ_demo'))).toBe(
      undefined,
    );
  });
});
