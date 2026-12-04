import { Order } from '../entities/order.entity';
import { Post } from '../entities/post.entity';
import { OrderAction } from '../enums/order-action.enum';
import { OrderParty } from '../enums/order-party.enum';
import { ORDER_ACTION_PARTY, ORDER_TRANSITIONS } from './orders.constants';
import { invalidTransitionError, notOrderPartyError } from './orders.errors';

export function isOrderParty(
  order: Order,
  post: Post,
  userId: string,
): boolean {
  return order.buyerId === userId || post.sellerId === userId;
}

export function assertOrderParty(
  order: Order,
  post: Post,
  userId: string,
): void {
  if (!isOrderParty(order, post, userId)) {
    throw notOrderPartyError();
  }
}

export function assertActionParty(
  order: Order,
  post: Post,
  action: OrderAction,
  userId: string,
): void {
  const isParty: Record<OrderParty, boolean> = {
    [OrderParty.Seller]: post.sellerId === userId,
    [OrderParty.Buyer]: order.buyerId === userId,
    [OrderParty.Both]: isOrderParty(order, post, userId),
  };
  const allowed = isParty[ORDER_ACTION_PARTY[action]];
  if (!allowed) {
    throw notOrderPartyError();
  }
}

export function assertTransitionAllowed(
  order: Order,
  action: OrderAction,
): void {
  if (!ORDER_TRANSITIONS[action].from.includes(order.status)) {
    throw invalidTransitionError(action, order.status);
  }
}
