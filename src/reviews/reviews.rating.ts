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

export async function accumulateRating(
  manager: EntityManager,
  userId: string,
  stars: number,
): Promise<void> {
  const user = await manager.findOneByOrFail(User, { id: userId });
  const count = user.reviewCount;
  const next = (Number(user.rating) * count + stars) / (count + 1);
  await manager.update(
    User,
    { id: userId },
    { rating: roundRating(next), reviewCount: count + 1 },
  );
}
