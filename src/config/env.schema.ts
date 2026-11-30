import { z } from 'zod';
import {
  DEFAULT_CORS_ORIGINS,
  DEFAULT_JWT_EXPIRES_IN,
  DEFAULT_REFRESH_EXPIRES_IN,
  DEFAULT_THROTTLE_AUTH_LIMIT,
  DEFAULT_THROTTLE_LIMIT,
  DEFAULT_THROTTLE_TTL_MS,
  EXPIRES_IN_PATTERN,
} from '../common/constants/auth';
import { DEFAULT_PRICE_LIMIT } from '../common/constants/price';

function emptyToUndefined(value: unknown): unknown {
  return value === '' || value === undefined || value === null
    ? undefined
    : value;
}

const requiredEnv = (name: string) =>
  z
    .string({ error: `Thiếu biến môi trường ${name}` })
    .trim()
    .min(1, `Thiếu biến môi trường ${name}`);

const expiresInEnv = (name: string, defaultValue: string) =>
  z.preprocess(
    emptyToUndefined,
    z
      .string({ error: `${name} phải có dạng số và đơn vị s, m, h hoặc d` })
      .trim()
      .regex(EXPIRES_IN_PATTERN, `${name} phải có dạng số và đơn vị s, m, h hoặc d`)
      .default(defaultValue),
  );

const positiveIntEnv = (name: string, defaultValue: number) =>
  z.preprocess(
    emptyToUndefined,
    z.coerce
      .number({ error: `${name} phải là số nguyên dương` })
      .int(`${name} phải là số nguyên dương`)
      .positive(`${name} phải là số nguyên dương`)
      .default(defaultValue),
  );

export const envSchema = z
  .object({
    PORT: z.preprocess(
      emptyToUndefined,
      z.coerce
        .number({ error: 'PORT phải là số nguyên dương' })
        .int('PORT phải là số nguyên dương')
        .positive('PORT phải là số nguyên dương')
        .default(3000),
    ),
    DB_HOST: requiredEnv('DB_HOST'),
    DB_PORT: z.preprocess(
      emptyToUndefined,
      z.coerce
        .number({ error: 'DB_PORT phải là số nguyên dương' })
        .int('DB_PORT phải là số nguyên dương')
        .positive('DB_PORT phải là số nguyên dương')
        .default(5432),
    ),
    DB_USERNAME: requiredEnv('DB_USERNAME'),
    DB_PASSWORD: z
      .string({ error: 'Thiếu biến môi trường DB_PASSWORD' })
      .min(1, 'Thiếu biến môi trường DB_PASSWORD'),
    DB_NAME: requiredEnv('DB_NAME'),
    MAX_PRICE: z.preprocess(
      emptyToUndefined,
      z.coerce
        .number({ error: 'MAX_PRICE phải là số nguyên dương' })
        .int('MAX_PRICE phải là số nguyên dương')
        .positive('MAX_PRICE phải là số nguyên dương')
        .default(DEFAULT_PRICE_LIMIT),
    ),
    JWT_SECRET: requiredEnv('JWT_SECRET'),
    JWT_EXPIRES_IN: expiresInEnv('JWT_EXPIRES_IN', DEFAULT_JWT_EXPIRES_IN),
    JWT_REFRESH_EXPIRES_IN: expiresInEnv(
      'JWT_REFRESH_EXPIRES_IN',
      DEFAULT_REFRESH_EXPIRES_IN,
    ),
    CORS_ORIGINS: z.preprocess(
      emptyToUndefined,
      z
        .string({ error: 'Thiếu biến môi trường CORS_ORIGINS' })
        .trim()
        .min(1, 'Thiếu biến môi trường CORS_ORIGINS')
        .default(DEFAULT_CORS_ORIGINS),
    ),
    THROTTLE_TTL_MS: positiveIntEnv('THROTTLE_TTL_MS', DEFAULT_THROTTLE_TTL_MS),
    THROTTLE_LIMIT: positiveIntEnv('THROTTLE_LIMIT', DEFAULT_THROTTLE_LIMIT),
    THROTTLE_AUTH_LIMIT: positiveIntEnv(
      'THROTTLE_AUTH_LIMIT',
      DEFAULT_THROTTLE_AUTH_LIMIT,
    ),
  })
  .passthrough();

export type EnvVars = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): EnvVars {
  const result = envSchema.safeParse(config);
  if (!result.success) {
    const messages = [
      ...new Set(result.error.issues.map((issue) => issue.message)),
    ];
    throw new Error(`Cấu hình môi trường không hợp lệ: ${messages.join('; ')}`);
  }
  return result.data;
}