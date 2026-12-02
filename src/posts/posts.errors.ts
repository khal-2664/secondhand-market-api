import { HttpStatus } from '@nestjs/common';
import { AppError } from '../common/app-error';

export function postNotFoundError(): AppError {
  return new AppError(
    'POST_NOT_FOUND',
    'Không tìm thấy tin đăng',
    HttpStatus.NOT_FOUND,
  );
}

export function notPostOwnerError(): AppError {
  return new AppError(
    'NOT_POST_OWNER',
    'Bạn không có quyền thao tác trên tin đăng này',
    HttpStatus.FORBIDDEN,
  );
}

export function postSoldError(): AppError {
  return new AppError(
    'POST_SOLD',
    'Tin đã bán, không sửa được nữa',
    HttpStatus.FORBIDDEN,
  );
}

export function priceTooHighError(limit: number): AppError {
  return new AppError(
    'PRICE_TOO_HIGH',
    `Giá không được vượt quá ${limit} VND`,
    HttpStatus.BAD_REQUEST,
  );
}
