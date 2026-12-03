import type { Order } from '../entities/order.entity';

export type OrderListMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export type OrderListResult = {
  items: Order[];
  meta: OrderListMeta;
};
