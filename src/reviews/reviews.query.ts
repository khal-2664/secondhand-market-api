import { SelectQueryBuilder } from 'typeorm';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { Review } from '../entities/review.entity';

export function applyReviewListQuery(
  qb: SelectQueryBuilder<Review>,
  revieweeId: string,
  query: PaginationQueryDto,
): SelectQueryBuilder<Review> {
  return qb
    .where('review.revieweeId = :revieweeId', { revieweeId })
    .orderBy('review.createdAt', 'DESC')
    .addOrderBy('review.id', 'DESC')
    .skip((query.page - 1) * query.limit)
    .take(query.limit);
}
