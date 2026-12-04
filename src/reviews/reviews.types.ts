import type { PaginationMeta } from '../common/utils/pagination.util';
import type { Review } from '../entities/review.entity';

export type ReviewListResult = {
  items: Review[];
  meta: PaginationMeta;
};
