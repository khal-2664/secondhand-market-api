import { HttpStatus } from '@nestjs/common';
import { Order } from '../entities/order.entity';
import { Post } from '../entities/post.entity';
import { OrderAction } from '../enums/order-action.enum';
import { OrderStatus } from '../enums/order-status.enum';
import {
  assertActionParty,
  assertOrderParty,
  assertTransitionAllowed,
} from './orders.rules';

describe('orders.rules', () => {
  const post = { id: 'post-1', sellerId: 'seller-1' } as Post;
  const orderOf = (status: OrderStatus) =>
    ({ id: 'order-1', buyerId: 'buyer-1', status }) as Order;

  describe('assertTransitionAllowed', () => {
    const valid: [OrderAction, OrderStatus][] = [
      [OrderAction.Confirm, OrderStatus.Pending],
      [OrderAction.Complete, OrderStatus.Confirmed],
      [OrderAction.Cancel, OrderStatus.Pending],
      [OrderAction.Cancel, OrderStatus.Confirmed],
    ];
    const invalid: [OrderAction, OrderStatus][] = [
      [OrderAction.Confirm, OrderStatus.Confirmed],
      [OrderAction.Confirm, OrderStatus.Completed],
      [OrderAction.Confirm, OrderStatus.Cancelled],
      [OrderAction.Complete, OrderStatus.Pending],
      [OrderAction.Complete, OrderStatus.Completed],
      [OrderAction.Complete, OrderStatus.Cancelled],
      [OrderAction.Cancel, OrderStatus.Completed],
      [OrderAction.Cancel, OrderStatus.Cancelled],
    ];

    it.each(valid)('%s từ %s được phép', (action, status) => {
      expect(() =>
        assertTransitionAllowed(orderOf(status), action),
      ).not.toThrow();
    });

    it.each(invalid)(
      '%s từ %s trả 409 QT4_INVALID_TRANSITION kèm cả hành động lẫn trạng thái',
      (action, status) => {
        let caught: unknown;
        try {
          assertTransitionAllowed(orderOf(status), action);
        } catch (err) {
          caught = err;
        }
        expect(caught).toMatchObject({
          code: 'QT4_INVALID_TRANSITION',
          status: HttpStatus.CONFLICT,
        });
        const message = (caught as { message: string }).message;
        expect(message).toContain(action);
        expect(message).toContain(status);
      },
    );
  });

  describe('assertActionParty', () => {
    const order = orderOf(OrderStatus.Pending);

    it('confirm chỉ người bán', () => {
      expect(() =>
        assertActionParty(order, post, OrderAction.Confirm, 'seller-1'),
      ).not.toThrow();
      expect(() =>
        assertActionParty(order, post, OrderAction.Confirm, 'buyer-1'),
      ).toThrow(expect.objectContaining({ code: 'NOT_ORDER_PARTY' }));
    });

    it('complete chỉ người mua', () => {
      expect(() =>
        assertActionParty(order, post, OrderAction.Complete, 'buyer-1'),
      ).not.toThrow();
      expect(() =>
        assertActionParty(order, post, OrderAction.Complete, 'seller-1'),
      ).toThrow(expect.objectContaining({ code: 'NOT_ORDER_PARTY' }));
    });

    it('cancel cho cả hai bên, người ngoài cuộc bị 403', () => {
      expect(() =>
        assertActionParty(order, post, OrderAction.Cancel, 'seller-1'),
      ).not.toThrow();
      expect(() =>
        assertActionParty(order, post, OrderAction.Cancel, 'buyer-1'),
      ).not.toThrow();
      expect(() =>
        assertActionParty(order, post, OrderAction.Cancel, 'stranger'),
      ).toThrow(
        expect.objectContaining({
          code: 'NOT_ORDER_PARTY',
          status: HttpStatus.FORBIDDEN,
        }),
      );
    });
  });

  describe('assertOrderParty', () => {
    it('chỉ người mua hoặc người bán xem được đơn', () => {
      const order = orderOf(OrderStatus.Pending);
      expect(() => assertOrderParty(order, post, 'buyer-1')).not.toThrow();
      expect(() => assertOrderParty(order, post, 'seller-1')).not.toThrow();
      expect(() => assertOrderParty(order, post, 'stranger')).toThrow(
        expect.objectContaining({ code: 'NOT_ORDER_PARTY' }),
      );
    });
  });
});
