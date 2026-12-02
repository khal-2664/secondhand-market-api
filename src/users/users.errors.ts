import { HttpStatus } from '@nestjs/common';
import { AppError } from '../common/app-error';

export function userNotFoundError(): AppError {
  return new AppError(
    'USER_NOT_FOUND',
    'Không tìm thấy người dùng',
    HttpStatus.NOT_FOUND,
  );
}
