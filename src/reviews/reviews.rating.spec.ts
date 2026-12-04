import { EntityManager } from 'typeorm';
import { User } from '../entities/user.entity';
import { recalculateRating, roundRating } from './reviews.rating';

async function accumulateRating(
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

describe('reviews.rating', () => {
  const builder = {
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    getRawOne: jest.fn(),
  };
  const manager = {
    createQueryBuilder: jest.fn(() => builder),
    update: jest.fn(),
    findOneByOrFail: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('roundRating', () => {
    it('làm tròn một chữ số thập phân và trả về số', () => {
      expect(roundRating(4)).toBe(4);
      expect(roundRating(3.6666667)).toBe(3.7);
      expect(typeof roundRating(4.04)).toBe('number');
    });
  });

  describe('recalculateRating', () => {
    it('tính trung bình từ toàn bộ đánh giá bằng COALESCE và ghi cả số lượt', async () => {
      builder.getRawOne.mockResolvedValue({
        avg: '4.0000000000000000',
        total: '3',
      });

      await recalculateRating(manager as never, 'seller-1');

      expect(builder.select).toHaveBeenCalledWith(
        'COALESCE(AVG(review.stars), 0)',
        'avg',
      );
      expect(builder.where).toHaveBeenCalledWith(
        'review.revieweeId = :userId',
        { userId: 'seller-1' },
      );
      expect(manager.update).toHaveBeenCalledWith(
        User,
        { id: 'seller-1' },
        { rating: 4, reviewCount: 3 },
      );
    });

    it('chưa có đánh giá nào thì điểm về 0 và số lượt về 0', async () => {
      builder.getRawOne.mockResolvedValue({ avg: '0', total: '0' });

      await recalculateRating(manager as never, 'seller-1');

      expect(manager.update).toHaveBeenCalledWith(
        User,
        { id: 'seller-1' },
        { rating: 0, reviewCount: 0 },
      );
    });
  });

  describe('accumulateRating', () => {
    it('đánh giá đầu tiên đặt điểm bằng số sao', async () => {
      manager.findOneByOrFail.mockResolvedValue({ rating: 0, reviewCount: 0 });

      await accumulateRating(manager as never, 'seller-1', 5);

      expect(manager.update).toHaveBeenCalledWith(
        User,
        { id: 'seller-1' },
        { rating: 5, reviewCount: 1 },
      );
    });

    it('chuỗi 5, 3, 4 ra 4.0 giống bản tính lại', async () => {
      let state = { rating: 0, reviewCount: 0 };
      manager.findOneByOrFail.mockImplementation(async () => ({ ...state }));
      manager.update.mockImplementation(
        async (_e: unknown, _w: unknown, patch: typeof state) => {
          state = patch;
        },
      );

      for (const stars of [5, 3, 4]) {
        await accumulateRating(manager as never, 'seller-1', stars);
      }

      expect(state).toEqual({ rating: 4, reviewCount: 3 });
    });

    it('xóa một đánh giá ở nguồn thì bản cộng dồn không tự sửa', async () => {
      manager.findOneByOrFail.mockResolvedValue({ rating: 4, reviewCount: 3 });
      builder.getRawOne.mockResolvedValue({ avg: '4.5', total: '2' });

      await accumulateRating(manager as never, 'seller-1', 5);
      const accumulated = manager.update.mock.calls[0][2];
      await recalculateRating(manager as never, 'seller-1');
      const recalculated = manager.update.mock.calls[1][2];

      expect(accumulated).toEqual({ rating: 4.3, reviewCount: 4 });
      expect(recalculated).toEqual({ rating: 4.5, reviewCount: 2 });
    });
  });
});
