import { HttpStatus } from '@nestjs/common';
import { AppError } from '../common/app-error';

export function emailTakenError(): AppError {
  return new AppError(
    'EMAIL_TAKEN',
    'Email đã được sử dụng',
    HttpStatus.CONFLICT,
  );
}

export function invalidCredentialsError(): AppError {
  return new AppError(
    'INVALID_CREDENTIALS',
    'Email hoặc mật khẩu không đúng',
    HttpStatus.UNAUTHORIZED,
  );
}

export function invalidRefreshTokenError(): AppError {
  return new AppError(
    'INVALID_REFRESH_TOKEN',
    'Refresh token không hợp lệ, đã hết hạn hoặc đã bị thu hồi',
    HttpStatus.UNAUTHORIZED,
  );
}

export function invalidTokenError(): AppError {
  return new AppError(
    'INVALID_TOKEN',
    'Token không hợp lệ hoặc đã hết hạn',
    HttpStatus.UNAUTHORIZED,
  );
}

export function accountLockedError(): AppError {
  return new AppError(
    'ACCOUNT_LOCKED',
    'Tài khoản đã bị khóa',
    HttpStatus.UNAUTHORIZED,
  );
}
