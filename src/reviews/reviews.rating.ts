import { EntityManager } from 'typeorm';
import { Review } from '../entities/review.entity';
import { User } from '../entities/user.entity';
import { RATING_FRACTION_DIGITS } from './reviews.constants';

type RatingAggregate = { avg: string; total: string };

export function roundRating(value: number): number {
  return Number(value.toFixed(RATING_FRACTION_DIGITS));
}

export async function recalculateRating(
  manager: EntityManager,
  userId: string,
): Promise<void> {
  const aggregate = await manager
    .createQueryBuilder(Review, 'review')
    .select('COALESCE(AVG(review.stars), 0)', 'avg')
    .addSelect('COUNT(review.id)', 'total')
    .where('review.revieweeId = :userId', { userId })
    .getRawOne<RatingAggregate>();

  await manager.update(
    User,
    { id: userId },
    {
      rating: roundRating(Number(aggregate?.avg ?? 0)),
      reviewCount: Number(aggregate?.total ?? 0),
    },
  );
}
