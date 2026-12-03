import { SelectQueryBuilder } from 'typeorm';
import { Order } from '../entities/order.entity';
import { QueryOrdersDto } from './dto/query-orders.dto';
import { OrderListMeta } from './orders.types';

export function applyOrderListQuery(
  qb: SelectQueryBuilder<Order>,
  buyerId: string,
  query: QueryOrdersDto,
): SelectQueryBuilder<Order> {
  return qb
    .where('order.buyerId = :buyerId', { buyerId })
    .orderBy('order.createdAt', 'DESC')
    .addOrderBy('order.id', 'DESC')
    .skip((query.page - 1) * query.limit)
    .take(query.limit);
}

export function toOrderListMeta(
  query: QueryOrdersDto,
  total: number,
): OrderListMeta {
  return {
    page: query.page,
    limit: query.limit,
    total,
    totalPages: Math.ceil(total / query.limit),
  };
}
