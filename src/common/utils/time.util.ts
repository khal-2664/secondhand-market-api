import { EXPIRES_IN_PATTERN } from '../constants/auth';
import { TIME_UNIT_MS } from '../constants/time';

export function expiresInToMs(value: string): number {
  const match = EXPIRES_IN_PATTERN.exec(value);
  if (!match) {
    throw new Error(`Định dạng thời gian hết hạn không hợp lệ: ${value}`);
  }
  const amount = Number(match[1]);
  const unit = match[2] as keyof typeof TIME_UNIT_MS;
  return amount * TIME_UNIT_MS[unit];
}
