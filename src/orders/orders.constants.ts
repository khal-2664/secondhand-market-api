import { OrderStatus } from '../enums/order-status.enum';

export const ACTIVE_ORDER_STATUSES = [
  OrderStatus.Pending,
  OrderStatus.Confirmed,
] as const;

export const UQ_ORDERS_ACTIVE_POST = 'UQ_orders_active_post';
export const UQ_ORDERS_IDEMPOTENCY_KEY = 'UQ_orders_idempotency_key';
