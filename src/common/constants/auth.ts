export const DEFAULT_JWT_EXPIRES_IN = '15m';
export const DEFAULT_REFRESH_EXPIRES_IN = '7d';
export const DEFAULT_CORS_ORIGINS = 'http://localhost:5173';
export const DEFAULT_THROTTLE_TTL_MS = 10_000;
export const DEFAULT_THROTTLE_LIMIT = 30;
export const DEFAULT_THROTTLE_AUTH_LIMIT = 5;

const EXPIRES_IN_MULTIPLIERS = {
  s: 1000,
  m: 60_000,
  h: 3_600_000,
  d: 86_400_000,
} as const;

export const EXPIRES_IN_PATTERN = /^\d+[smhd]$/;

export function expiresInToMs(value: string): number {
  const match = /^(\d+)([smhd])$/.exec(value);
  if (!match) {
    throw new Error(`Định dạng thời gian hết hạn không hợp lệ: ${value}`);
  }
  const amount = Number(match[1]);
  const unit = match[2] as keyof typeof EXPIRES_IN_MULTIPLIERS;
  return amount * EXPIRES_IN_MULTIPLIERS[unit];
}