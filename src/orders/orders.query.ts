import { SelectQueryBuilder } from 'typeorm';
import { Order } from '../entities/order.entity';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';

export function applyOrderListQuery(
  qb: SelectQueryBuilder<Order>,
  buyerId: string,
  query: PaginationQueryDto,
): SelectQueryBuilder<Order> {
  return qb
    .where('order.buyerId = :buyerId', { buyerId })
    .orderBy('order.createdAt', 'DESC')
    .addOrderBy('order.id', 'DESC')
    .skip((query.page - 1) * query.limit)
    .take(query.limit);
}
