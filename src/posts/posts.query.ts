import { SelectQueryBuilder } from 'typeorm';
import { Post } from '../entities/post.entity';
import { QueryPostsDto } from './dto/query-posts.dto';
import { POST_SORT_COLUMNS } from './posts.constants';

export function applyPostListFilters(
  qb: SelectQueryBuilder<Post>,
  query: QueryPostsDto,
): SelectQueryBuilder<Post> {
  if (query.categoryId !== undefined) {
    qb.andWhere('post.categoryId = :categoryId', {
      categoryId: query.categoryId,
    });
  }
  if (query.minPrice !== undefined) {
    qb.andWhere('post.price >= :minPrice', { minPrice: query.minPrice });
  }
  if (query.maxPrice !== undefined) {
    qb.andWhere('post.price <= :maxPrice', { maxPrice: query.maxPrice });
  }
  if (query.q) {
    qb.andWhere('post.title ILIKE :keyword', { keyword: `%${query.q}%` });
  }

  return qb
    .orderBy(POST_SORT_COLUMNS[query.sortBy], query.order)
    .addOrderBy('post.id', query.order)
    .skip((query.page - 1) * query.limit)
    .take(query.limit);
}

export function toPostListMeta(
  query: QueryPostsDto,
  total: number,
): {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
} {
  return {
    page: query.page,
    limit: query.limit,
    total,
    totalPages: Math.ceil(total / query.limit),
  };
}
