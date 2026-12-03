import { Order } from '../entities/order.entity';
import { OrderStatus } from '../enums/order-status.enum';
import { notOrderBuyerError, orderNotCompletedError } from './reviews.errors';

export function assertReviewerIsBuyer(order: Order, reviewerId: string): void {
  if (order.buyerId !== reviewerId) {
    throw notOrderBuyerError();
  }
}

export function assertOrderCompleted(order: Order): void {
  if (order.status !== OrderStatus.Completed) {
    throw orderNotCompletedError();
  }
}
