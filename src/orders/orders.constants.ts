import { OrderAction } from '../enums/order-action.enum';
import { OrderParty } from '../enums/order-party.enum';
import { OrderStatus } from '../enums/order-status.enum';
import { PostStatus } from '../enums/post-status.enum';

export const ACTIVE_ORDER_STATUSES = [
  OrderStatus.Pending,
  OrderStatus.Confirmed,
] as const;

export const UQ_ORDERS_ACTIVE_POST = 'UQ_orders_active_post';
export const UQ_ORDERS_ACTIVE_POST_WHERE =
  "(status = ANY (ARRAY['pending'::order_status, 'confirmed'::order_status]))";
export const UQ_ORDERS_IDEMPOTENCY_KEY = 'UQ_orders_idempotency_key';

export type OrderTransition = {
  from: readonly OrderStatus[];
  to: OrderStatus;
  postStatus?: PostStatus;
};

export const ORDER_TRANSITIONS: Record<OrderAction, OrderTransition> = {
  [OrderAction.Confirm]: {
    from: [OrderStatus.Pending],
    to: OrderStatus.Confirmed,
  },
  [OrderAction.Complete]: {
    from: [OrderStatus.Confirmed],
    to: OrderStatus.Completed,
    postStatus: PostStatus.Sold,
  },
  [OrderAction.Cancel]: {
    from: [OrderStatus.Pending, OrderStatus.Confirmed],
    to: OrderStatus.Cancelled,
    postStatus: PostStatus.Available,
  },
};

export const ORDER_ACTION_PARTY: Record<OrderAction, OrderParty> = {
  [OrderAction.Confirm]: OrderParty.Seller,
  [OrderAction.Complete]: OrderParty.Buyer,
  [OrderAction.Cancel]: OrderParty.Both,
};
