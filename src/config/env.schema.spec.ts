import {
  DEFAULT_CORS_ORIGINS,
  DEFAULT_JWT_EXPIRES_IN,
  DEFAULT_REFRESH_EXPIRES_IN,
  DEFAULT_THROTTLE_AUTH_LIMIT,
  DEFAULT_THROTTLE_LIMIT,
  DEFAULT_THROTTLE_TTL_MS,
} from '../common/constants/auth';
import { DEFAULT_PRICE_LIMIT } from '../common/constants/price';
import { validateEnv } from './env.schema';

const valid = {
  DB_HOST: 'localhost',
  DB_PORT: '5432',
  DB_USERNAME: 'postgres',
  DB_PASSWORD: 'postgres',
  DB_NAME: 'secondhand_market',
  JWT_SECRET: 'dev-only-change-me-use-a-long-random-secret',
};

describe('validateEnv', () => {
  it('nhận cấu hình hợp lệ và gán PORT mặc định', () => {
    const result = validateEnv({ ...valid });
    expect(result.PORT).toBe(3000);
    expect(result.DB_HOST).toBe('localhost');
    expect(result.DB_PORT).toBe(5432);
    expect(result.DB_NAME).toBe('secondhand_market');
    expect(result.MAX_PRICE).toBe(DEFAULT_PRICE_LIMIT);
    expect(result.JWT_EXPIRES_IN).toBe(DEFAULT_JWT_EXPIRES_IN);
    expect(result.JWT_REFRESH_EXPIRES_IN).toBe(DEFAULT_REFRESH_EXPIRES_IN);
    expect(result.CORS_ORIGINS).toBe(DEFAULT_CORS_ORIGINS);
    expect(result.THROTTLE_TTL_MS).toBe(DEFAULT_THROTTLE_TTL_MS);
    expect(result.THROTTLE_LIMIT).toBe(DEFAULT_THROTTLE_LIMIT);
    expect(result.THROTTLE_AUTH_LIMIT).toBe(DEFAULT_THROTTLE_AUTH_LIMIT);
  });

  it('đọc MAX_PRICE là số nguyên dương', () => {
    const result = validateEnv({ ...valid, MAX_PRICE: '25000000' });
    expect(result.MAX_PRICE).toBe(25_000_000);
  });

  it('dùng giá trị mặc định khi để trống MAX_PRICE', () => {
    const result = validateEnv({ ...valid, MAX_PRICE: '' });
    expect(result.MAX_PRICE).toBe(DEFAULT_PRICE_LIMIT);
  });

  it('ném lỗi tiếng Việt khi thiếu DB_NAME', () => {
    expect(() => validateEnv({ ...valid, DB_NAME: '' })).toThrow(
      /Cấu hình môi trường không hợp lệ:.*Thiếu biến môi trường DB_NAME/,
    );
    const { DB_NAME: _, ...rest } = valid;
    expect(() => validateEnv(rest)).toThrow(/Thiếu biến môi trường DB_NAME/);
  });

  it('ném lỗi tiếng Việt khi thiếu JWT_SECRET', () => {
    const { JWT_SECRET: _, ...rest } = valid;
    expect(() => validateEnv(rest)).toThrow(/Thiếu biến môi trường JWT_SECRET/);
  });

  it('ném lỗi tiếng Việt khi JWT_EXPIRES_IN sai định dạng', () => {
    expect(() => validateEnv({ ...valid, JWT_EXPIRES_IN: '15min' })).toThrow(
      /JWT_EXPIRES_IN phải có dạng số và đơn vị s, m, h hoặc d/,
    );
  });

  it('ném lỗi tiếng Việt khi MAX_PRICE không phải số nguyên dương', () => {
    expect(() => validateEnv({ ...valid, MAX_PRICE: 'abc' })).toThrow(
      /Cấu hình môi trường không hợp lệ:.*MAX_PRICE phải là số nguyên dương/,
    );
    expect(() => validateEnv({ ...valid, MAX_PRICE: '-1' })).toThrow(
      /MAX_PRICE phải là số nguyên dương/,
    );
    expect(() => validateEnv({ ...valid, MAX_PRICE: '1.5' })).toThrow(
      /MAX_PRICE phải là số nguyên dương/,
    );
  });
});