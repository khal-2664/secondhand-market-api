import { HttpStatus } from '@nestjs/common';
import { AppError } from '../common/app-error';
import { OrderAction } from '../enums/order-action.enum';
import { OrderStatus } from '../enums/order-status.enum';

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

export function orderNotFoundError(
  status: HttpStatus = HttpStatus.BAD_REQUEST,
): AppError {
  return new AppError('ORDER_NOT_FOUND', 'Không tìm thấy đơn mua', status);
}

export function notOrderPartyError(): AppError {
  return new AppError(
    'NOT_ORDER_PARTY',
    'Bạn không phải bên được phép thực hiện thao tác này trên đơn',
    HttpStatus.FORBIDDEN,
  );
}

export function invalidTransitionError(
  action: OrderAction,
  status: OrderStatus,
): AppError {
  return new AppError(
    'QT4_INVALID_TRANSITION',
    `Không thể ${action} đơn đang ở trạng thái ${status} (QT4)`,
    HttpStatus.CONFLICT,
  );
}
