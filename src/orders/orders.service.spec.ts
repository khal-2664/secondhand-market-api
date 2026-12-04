import { HttpStatus } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource, QueryFailedError } from 'typeorm';
import { PG_UNIQUE_VIOLATION } from '../common/constants/postgres-error-codes';
import { Order } from '../entities/order.entity';
import { OrderStatusHistory } from '../entities/order-status-history.entity';
import { Post } from '../entities/post.entity';
import { OrderAction } from '../enums/order-action.enum';
import { OrderStatus } from '../enums/order-status.enum';
import { PostStatus } from '../enums/post-status.enum';
import {
  UQ_ORDERS_ACTIVE_POST,
  UQ_ORDERS_IDEMPOTENCY_KEY,
} from './orders.constants';
import { OrdersService } from './orders.service';

describe('OrdersService', () => {
  const post = {
    id: 'post-1',
    sellerId: 'seller-1',
    price: 1_250_000,
    status: PostStatus.Available,
  } as Post;

  const manager = {
    findOne: jest.fn(),
    findOneBy: jest.fn(),
    create: jest.fn((_cls: unknown, data: Partial<Order>) => data),
    save: jest.fn(async (data: Partial<Order> | Post) => data),
  };
  const dataSource = { transaction: jest.fn() };
  const orders = {
    findOneBy: jest.fn(),
    createQueryBuilder: jest.fn(),
  };
  const runInTransaction = async (work: (m: typeof manager) => unknown) =>
    work(manager);

  let service: OrdersService;

  const queryError = (constraint: string) =>
    new QueryFailedError(
      'INSERT',
      [],
      Object.assign(new Error(), { code: PG_UNIQUE_VIOLATION, constraint }),
    );

  beforeEach(async () => {
    jest.clearAllMocks();
    dataSource.transaction.mockImplementation(runInTransaction);
    orders.findOneBy.mockReset();
    post.status = PostStatus.Available;
    manager.findOne.mockImplementation((entity: unknown) => {
      if (entity === Post) {
        return Promise.resolve(post);
      }
      return Promise.resolve(null);
    });
    manager.findOneBy.mockResolvedValue(null);
    const moduleRef = await Test.createTestingModule({
      providers: [
        OrdersService,
        { provide: DataSource, useValue: dataSource },
        { provide: getRepositoryToken(Order), useValue: orders },
        { provide: getRepositoryToken(Post), useValue: {} },
        { provide: getRepositoryToken(OrderStatusHistory), useValue: {} },
      ],
    }).compile();
    service = moduleRef.get(OrdersService);
  });

  it('tạo đơn pending, chốt amount theo giá tin và đổi tin sang reserved', async () => {
    const result = await service.create({ postId: 'post-1' }, 'buyer-1');

    expect(manager.save).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        postId: 'post-1',
        buyerId: 'buyer-1',
        amount: 1_250_000,
        status: OrderStatus.Pending,
      }),
    );
    expect(post.status).toBe(PostStatus.Reserved);
    expect(manager.save).toHaveBeenLastCalledWith(post);
    expect(result).toMatchObject({
      buyerId: 'buyer-1',
      amount: 1_250_000,
      status: OrderStatus.Pending,
    });
  });

  it('nạp tin kèm khóa pessimistic_write trước khi kiểm tra', async () => {
    await service.create({ postId: 'post-1' }, 'buyer-1');

    expect(manager.findOne).toHaveBeenCalledWith(Post, {
      where: { id: 'post-1' },
      lock: { mode: 'pessimistic_write' },
    });
  });

  it('người bán tự mua trả 400 QT1_SELF_PURCHASE và không ghi đơn', async () => {
    await expect(
      service.create({ postId: 'post-1' }, 'seller-1'),
    ).rejects.toMatchObject({
      code: 'QT1_SELF_PURCHASE',
      status: HttpStatus.BAD_REQUEST,
    });
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('tin không available trả 409 QT2_NOT_AVAILABLE', async () => {
    post.status = PostStatus.Reserved;

    await expect(
      service.create({ postId: 'post-1' }, 'buyer-1'),
    ).rejects.toMatchObject({
      code: 'QT2_NOT_AVAILABLE',
      status: HttpStatus.CONFLICT,
    });
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('tin còn đơn pending trả 409 QT3_ORDER_EXISTS', async () => {
    manager.findOne.mockImplementation((entity: unknown) => {
      if (entity === Post) {
        return Promise.resolve(post);
      }
      return Promise.resolve({ id: 'order-old' });
    });

    await expect(
      service.create({ postId: 'post-1' }, 'buyer-1'),
    ).rejects.toMatchObject({
      code: 'QT3_ORDER_EXISTS',
      status: HttpStatus.CONFLICT,
    });
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('không có tin trả 400 POST_NOT_FOUND', async () => {
    manager.findOne.mockResolvedValue(null);

    await expect(
      service.create({ postId: 'post-9' }, 'buyer-1'),
    ).rejects.toMatchObject({
      code: 'POST_NOT_FOUND',
      status: HttpStatus.BAD_REQUEST,
    });
  });

  it('trả lại đơn cũ khi đã có Idempotency-Key', async () => {
    const existing = { id: 'order-1', idempotencyKey: 'key-1' };
    manager.findOneBy.mockResolvedValue(existing);

    await expect(
      service.create({ postId: 'post-1' }, 'buyer-1', 'key-1'),
    ).resolves.toEqual(existing);
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('vi phạm chỉ mục đơn đang hoạt động đổi thành 409 QT3_ORDER_EXISTS', async () => {
    dataSource.transaction.mockRejectedValue(queryError(UQ_ORDERS_ACTIVE_POST));

    await expect(
      service.create({ postId: 'post-1' }, 'buyer-1'),
    ).rejects.toMatchObject({
      code: 'QT3_ORDER_EXISTS',
      status: HttpStatus.CONFLICT,
    });
  });

  it('hai request cùng Idempotency-Key thì request sau nhận lại đơn đã tạo', async () => {
    const existing = { id: 'order-1', idempotencyKey: 'key-1' };
    dataSource.transaction.mockRejectedValue(
      queryError(UQ_ORDERS_IDEMPOTENCY_KEY),
    );
    orders.findOneBy.mockResolvedValue(existing);

    await expect(
      service.create({ postId: 'post-1' }, 'buyer-1', 'key-1'),
    ).resolves.toEqual(existing);
  });

  it('đơn không có thật khi xem chi tiết trả 404 ORDER_NOT_FOUND', async () => {
    orders.findOneBy.mockResolvedValue(null);

    await expect(service.findOne('order-9', 'buyer-1')).rejects.toMatchObject({
      code: 'ORDER_NOT_FOUND',
      status: HttpStatus.NOT_FOUND,
    });
  });

  it('đơn không có thật khi chuyển trạng thái trả 404 ORDER_NOT_FOUND và không ghi gì', async () => {
    await expect(
      service.transition('order-9', OrderAction.Confirm, 'seller-1'),
    ).rejects.toMatchObject({
      code: 'ORDER_NOT_FOUND',
      status: HttpStatus.NOT_FOUND,
    });
    expect(manager.save).not.toHaveBeenCalled();
  });
});
