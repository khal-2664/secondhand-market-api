import { HttpStatus } from '@nestjs/common';
import { AppError } from '../common/app-error';
import { PASSWORD_MIN_LENGTH } from '../common/constants/password';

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

export function weakPasswordError(): AppError {
  return new AppError(
    'VALIDATION_ERROR',
    `Mật khẩu phải có ít nhất ${PASSWORD_MIN_LENGTH} ký tự, gồm chữ hoa, chữ thường, chữ số và ký tự đặc biệt`,
    HttpStatus.BAD_REQUEST,
  );
}
