import { HttpStatus } from '@nestjs/common';
import { Order } from '../entities/order.entity';
import { OrderStatus } from '../enums/order-status.enum';
import { assertOrderCompleted, assertReviewerIsBuyer } from './reviews.rules';

describe('reviews.rules', () => {
  const orderOf = (status: OrderStatus) =>
    ({ id: 'order-1', buyerId: 'buyer-1', status }) as Order;

  it('người mua trong đơn được đánh giá', () => {
    expect(() =>
      assertReviewerIsBuyer(orderOf(OrderStatus.Completed), 'buyer-1'),
    ).not.toThrow();
  });

  it('người không phải người mua trả 403 NOT_ORDER_BUYER', () => {
    expect(() =>
      assertReviewerIsBuyer(orderOf(OrderStatus.Completed), 'seller-1'),
    ).toThrow(
      expect.objectContaining({
        code: 'NOT_ORDER_BUYER',
        status: HttpStatus.FORBIDDEN,
      }),
    );
  });

  it('đơn completed qua được kiểm tra', () => {
    expect(() =>
      assertOrderCompleted(orderOf(OrderStatus.Completed)),
    ).not.toThrow();
  });

  it.each([OrderStatus.Pending, OrderStatus.Confirmed, OrderStatus.Cancelled])(
    'đơn %s trả 409 QT6_ORDER_NOT_COMPLETED',
    (status) => {
      expect(() => assertOrderCompleted(orderOf(status))).toThrow(
        expect.objectContaining({
          code: 'QT6_ORDER_NOT_COMPLETED',
          status: HttpStatus.CONFLICT,
        }),
      );
    },
  );
});
