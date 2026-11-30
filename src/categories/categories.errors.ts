import { HttpStatus } from '@nestjs/common';
import { AppError } from '../common/app-error';

export function categoryNotFoundError(): AppError {
  return new AppError(
    'CATEGORY_NOT_FOUND',
    'Danh mục không tồn tại',
    HttpStatus.BAD_REQUEST,
  );
}
