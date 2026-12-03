import { HttpStatus } from '@nestjs/common';
import { Order } from '../entities/order.entity';
import { OrderStatusHistory } from '../entities/order-status-history.entity';
import { Post } from '../entities/post.entity';
import { OrderAction } from '../enums/order-action.enum';
import { OrderStatus } from '../enums/order-status.enum';
import { PostStatus } from '../enums/post-status.enum';
import { OrdersService } from './orders.service';

describe('OrdersService.transition', () => {
  const order = {
    id: 'order-1',
    postId: 'post-1',
    buyerId: 'buyer-1',
    status: OrderStatus.Pending,
  } as Order;
  const post = {
    id: 'post-1',
    sellerId: 'seller-1',
    status: PostStatus.Reserved,
  } as Post;

  const manager = {
    findOne: jest.fn(),
    findOneOrFail: jest.fn(),
    create: jest.fn((_cls: unknown, data: object) => data),
    save: jest.fn(async (data: object) => data),
  };
  const dataSource = {
    transaction: jest.fn(async (work: (m: typeof manager) => unknown) =>
      work(manager),
    ),
  };
  const orders = { findOneBy: jest.fn() };
  const posts = { findOneOrFail: jest.fn() };
  const history = { find: jest.fn() };

  let service: OrdersService;

  beforeEach(() => {
    jest.clearAllMocks();
    order.status = OrderStatus.Pending;
    post.status = PostStatus.Reserved;
    manager.findOne.mockResolvedValue(order);
    manager.findOneOrFail.mockResolvedValue(post);
    orders.findOneBy.mockResolvedValue(order);
    posts.findOneOrFail.mockResolvedValue(post);
    service = new OrdersService(
      dataSource as never,
      orders as never,
      posts as never,
      history as never,
    );
  });

  it('khóa đơn bằng pessimistic_write trước khi đọc trạng thái', async () => {
    await service.transition('order-1', OrderAction.Confirm, 'seller-1');

    expect(manager.findOne).toHaveBeenCalledWith(Order, {
      where: { id: 'order-1' },
      lock: { mode: 'pessimistic_write' },
    });
  });

  it('confirm đổi đơn sang confirmed, giữ tin reserved và ghi một dòng lịch sử', async () => {
    const result = await service.transition(
      'order-1',
      OrderAction.Confirm,
      'seller-1',
    );

    expect(result.status).toBe(OrderStatus.Confirmed);
    expect(post.status).toBe(PostStatus.Reserved);
    expect(manager.save).not.toHaveBeenCalledWith(post);
    expect(manager.create).toHaveBeenCalledWith(OrderStatusHistory, {
      orderId: 'order-1',
      fromStatus: OrderStatus.Pending,
      toStatus: OrderStatus.Confirmed,
      actorId: 'seller-1',
    });
  });

  it('complete đổi tin sang sold', async () => {
    order.status = OrderStatus.Confirmed;

    const result = await service.transition(
      'order-1',
      OrderAction.Complete,
      'buyer-1',
    );

    expect(result.status).toBe(OrderStatus.Completed);
    expect(post.status).toBe(PostStatus.Sold);
    expect(manager.save).toHaveBeenCalledWith(post);
  });

  it('cancel đưa tin về available', async () => {
    const result = await service.transition(
      'order-1',
      OrderAction.Cancel,
      'buyer-1',
    );

    expect(result.status).toBe(OrderStatus.Cancelled);
    expect(post.status).toBe(PostStatus.Available);
  });

  it('đơn không có thật trả 400 ORDER_NOT_FOUND', async () => {
    manager.findOne.mockResolvedValue(null);

    await expect(
      service.transition('order-x', OrderAction.Confirm, 'seller-1'),
    ).rejects.toMatchObject({
      code: 'ORDER_NOT_FOUND',
      status: HttpStatus.BAD_REQUEST,
    });
  });

  it('vi phạm QT4 trả 409 và không ghi gì', async () => {
    await expect(
      service.transition('order-1', OrderAction.Complete, 'buyer-1'),
    ).rejects.toMatchObject({
      code: 'QT4_INVALID_TRANSITION',
      status: HttpStatus.CONFLICT,
    });
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('kiểm quyền trước kiểm trạng thái: người mua gọi confirm trả 403', async () => {
    order.status = OrderStatus.Completed;

    await expect(
      service.transition('order-1', OrderAction.Confirm, 'buyer-1'),
    ).rejects.toMatchObject({
      code: 'NOT_ORDER_PARTY',
      status: HttpStatus.FORBIDDEN,
    });
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('xem chi tiết và lịch sử chỉ cho hai bên của đơn', async () => {
    await expect(service.findOne('order-1', 'stranger')).rejects.toMatchObject({
      code: 'NOT_ORDER_PARTY',
    });
    await expect(
      service.findHistory('order-1', 'stranger'),
    ).rejects.toMatchObject({ code: 'NOT_ORDER_PARTY' });
    await expect(service.findOne('order-1', 'buyer-1')).resolves.toBe(order);
  });

  it('đơn không có thật khi xem chi tiết trả 404 ORDER_NOT_FOUND', async () => {
    orders.findOneBy.mockResolvedValue(null);

    await expect(service.findOne('order-x', 'buyer-1')).rejects.toMatchObject({
      code: 'ORDER_NOT_FOUND',
      status: HttpStatus.NOT_FOUND,
    });
  });

  it('lịch sử truy vấn theo thứ tự thời gian tăng dần', async () => {
    history.find.mockResolvedValue([]);

    await service.findHistory('order-1', 'seller-1');

    expect(history.find).toHaveBeenCalledWith({
      where: { orderId: 'order-1' },
      order: { createdAt: 'ASC', id: 'ASC' },
    });
  });
});
