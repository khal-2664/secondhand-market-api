import { HttpStatus } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { PG_UNIQUE_VIOLATION } from '../common/constants/postgres-error-codes';
import { Order } from '../entities/order.entity';
import { Post } from '../entities/post.entity';
import { Review } from '../entities/review.entity';
import { User } from '../entities/user.entity';
import { OrderStatus } from '../enums/order-status.enum';
import { ReviewsService } from './reviews.service';

describe('ReviewsService', () => {
  const order = {
    id: 'order-1',
    postId: 'post-1',
    buyerId: 'buyer-1',
    status: OrderStatus.Completed,
  } as Order;
  const post = { id: 'post-1', sellerId: 'seller-1' } as Post;
  const aggregate = { avg: '5', total: '1' };

  const builder = {
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    getRawOne: jest.fn(),
  };
  const manager = {
    findOne: jest.fn(),
    findOneOrFail: jest.fn(),
    existsBy: jest.fn(),
    create: jest.fn((_cls: unknown, data: object) => data),
    save: jest.fn(async (data: object) => ({ id: 'review-1', ...data })),
    update: jest.fn(),
    createQueryBuilder: jest.fn(() => builder),
  };
  const dataSource = {
    transaction: jest.fn(async (work: (m: typeof manager) => unknown) =>
      work(manager),
    ),
  };
  const reviews = { createQueryBuilder: jest.fn() };
  const users = { existsBy: jest.fn() };
  const dto = { orderId: 'order-1', stars: 5, comment: 'Giao hàng đúng hẹn' };

  let service: ReviewsService;

  beforeEach(() => {
    jest.clearAllMocks();
    order.status = OrderStatus.Completed;
    manager.findOne.mockImplementation((entity: unknown) => {
      if (entity === Order) {
        return Promise.resolve(order);
      }
      if (entity === User) {
        return Promise.resolve({ id: 'seller-1' });
      }
      return Promise.resolve(null);
    });
    manager.findOneOrFail.mockResolvedValue(post);
    manager.existsBy.mockResolvedValue(false);
    builder.getRawOne.mockResolvedValue(aggregate);
    service = new ReviewsService(
      dataSource as never,
      reviews as never,
      users as never,
    );
  });

  it('khóa đơn rồi khóa người bán, lấy revieweeId từ sellerId của tin và cập nhật điểm trong cùng transaction', async () => {
    const result = await service.create(dto, 'buyer-1');

    expect(dataSource.transaction).toHaveBeenCalledTimes(1);
    expect(manager.findOne).toHaveBeenCalledWith(Order, {
      where: { id: 'order-1' },
      lock: { mode: 'pessimistic_write' },
    });
    expect(manager.findOneOrFail).toHaveBeenCalledWith(Post, {
      where: { id: 'post-1' },
      withDeleted: true,
    });
    expect(manager.findOne).toHaveBeenCalledWith(User, {
      where: { id: 'seller-1' },
      lock: { mode: 'pessimistic_write' },
    });
    expect(manager.create).toHaveBeenCalledWith(Review, {
      orderId: 'order-1',
      reviewerId: 'buyer-1',
      revieweeId: 'seller-1',
      stars: 5,
      comment: 'Giao hàng đúng hẹn',
    });
    expect(manager.update).toHaveBeenCalledWith(
      User,
      { id: 'seller-1' },
      { rating: 5, reviewCount: 1 },
    );
    expect(result).toMatchObject({ revieweeId: 'seller-1', stars: 5 });
  });

  it('bỏ comment thì lưu null', async () => {
    await service.create({ orderId: 'order-1', stars: 3 }, 'buyer-1');

    expect(manager.create).toHaveBeenCalledWith(
      Review,
      expect.objectContaining({ comment: null }),
    );
  });

  it('đơn không có thật trả 400 ORDER_NOT_FOUND', async () => {
    manager.findOne.mockImplementation((entity: unknown) =>
      Promise.resolve(entity === Order ? null : { id: 'seller-1' }),
    );

    await expect(service.create(dto, 'buyer-1')).rejects.toMatchObject({
      code: 'ORDER_NOT_FOUND',
      status: HttpStatus.BAD_REQUEST,
    });
  });

  it('người bán gửi đánh giá trả 403 NOT_ORDER_BUYER ngay cả khi đơn chưa hoàn tất', async () => {
    order.status = OrderStatus.Pending;

    await expect(service.create(dto, 'seller-1')).rejects.toMatchObject({
      code: 'NOT_ORDER_BUYER',
      status: HttpStatus.FORBIDDEN,
    });
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('đơn chưa completed trả 409 QT6_ORDER_NOT_COMPLETED', async () => {
    order.status = OrderStatus.Pending;

    await expect(service.create(dto, 'buyer-1')).rejects.toMatchObject({
      code: 'QT6_ORDER_NOT_COMPLETED',
      status: HttpStatus.CONFLICT,
    });
    expect(manager.save).not.toHaveBeenCalled();
    expect(manager.update).not.toHaveBeenCalled();
  });

  it('đơn đã có đánh giá trả 409 QT6_ALREADY_REVIEWED', async () => {
    manager.existsBy.mockResolvedValue(true);

    await expect(service.create(dto, 'buyer-1')).rejects.toMatchObject({
      code: 'QT6_ALREADY_REVIEWED',
      status: HttpStatus.CONFLICT,
    });
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('ràng buộc duy nhất trên order_id đổi thành 409 QT6_ALREADY_REVIEWED', async () => {
    manager.save.mockRejectedValueOnce(
      new QueryFailedError(
        'INSERT',
        [],
        Object.assign(new Error(), { code: PG_UNIQUE_VIOLATION }),
      ),
    );

    await expect(service.create(dto, 'buyer-1')).rejects.toMatchObject({
      code: 'QT6_ALREADY_REVIEWED',
    });
  });

  it('lỗi khác ràng buộc duy nhất được ném lại nguyên vẹn', async () => {
    manager.save.mockRejectedValueOnce(new Error('mất kết nối'));

    await expect(service.create(dto, 'buyer-1')).rejects.toThrow('mất kết nối');
  });

  describe('findByUser', () => {
    it('người dùng không có thật trả 404 USER_NOT_FOUND', async () => {
      users.existsBy.mockResolvedValue(false);

      await expect(
        service.findByUser('u-x', { page: 1, limit: 20 }),
      ).rejects.toMatchObject({
        code: 'USER_NOT_FOUND',
        status: HttpStatus.NOT_FOUND,
      });
    });

    it('trả items và meta phân trang, mới nhất trước', async () => {
      users.existsBy.mockResolvedValue(true);
      const listBuilder = {
        where: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        addOrderBy: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getManyAndCount: jest.fn().mockResolvedValue([[{ id: 'r1' }], 11]),
      };
      reviews.createQueryBuilder.mockReturnValue(listBuilder);

      const result = await service.findByUser('seller-1', {
        page: 2,
        limit: 5,
      });

      expect(listBuilder.orderBy).toHaveBeenCalledWith(
        'review.createdAt',
        'DESC',
      );
      expect(listBuilder.skip).toHaveBeenCalledWith(5);
      expect(listBuilder.take).toHaveBeenCalledWith(5);
      expect(result).toEqual({
        items: [{ id: 'r1' }],
        meta: { page: 2, limit: 5, total: 11, totalPages: 3 },
      });
    });
  });
});
