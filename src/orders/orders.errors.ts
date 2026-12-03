import { HttpStatus } from '@nestjs/common';
import { AppError } from '../common/app-error';

export function orderPostNotFoundError(): AppError {
  return new AppError(
    'POST_NOT_FOUND',
    'Không tìm thấy tin đăng',
    HttpStatus.BAD_REQUEST,
  );
}

export function selfPurchaseError(): AppError {
  return new AppError(
    'QT1_SELF_PURCHASE',
    'Không được đặt mua tin do chính mình đăng (QT1)',
    HttpStatus.BAD_REQUEST,
  );
}

export function postNotAvailableError(): AppError {
  return new AppError(
    'QT2_NOT_AVAILABLE',
    'Tin không còn ở trạng thái đang bán (QT2)',
    HttpStatus.CONFLICT,
  );
}

export function activeOrderExistsError(): AppError {
  return new AppError(
    'QT3_ORDER_EXISTS',
    'Tin đã có đơn đang hoạt động (QT3)',
    HttpStatus.CONFLICT,
  );
}
