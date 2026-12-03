import type { PaginationMeta } from '../common/utils/pagination.util';
import type { Order } from '../entities/order.entity';

export type OrderListResult = {
  items: Order[];
  meta: PaginationMeta;
};
