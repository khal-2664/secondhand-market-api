import { HttpStatus } from '@nestjs/common';
import { AppError } from '../common/app-error';

export function notOrderBuyerError(): AppError {
  return new AppError(
    'NOT_ORDER_BUYER',
    'Chỉ người mua trong đơn này mới được đánh giá',
    HttpStatus.FORBIDDEN,
  );
}

export function orderNotCompletedError(): AppError {
  return new AppError(
    'QT6_ORDER_NOT_COMPLETED',
    'Chỉ đánh giá được khi đơn đã hoàn tất (QT6)',
    HttpStatus.CONFLICT,
  );
}

export function alreadyReviewedError(): AppError {
  return new AppError(
    'QT6_ALREADY_REVIEWED',
    'Đơn này đã được đánh giá rồi (QT6)',
    HttpStatus.CONFLICT,
  );
}
