import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { toPaginationMeta } from '../common/utils/pagination.util';
import {
  isUniqueViolation,
  uniqueViolationConstraint,
} from '../common/utils/db-error.util';
import { Order } from '../entities/order.entity';
import { OrderStatusHistory } from '../entities/order-status-history.entity';
import { Post } from '../entities/post.entity';
import { OrderAction } from '../enums/order-action.enum';
import { OrderStatus } from '../enums/order-status.enum';
import { PostStatus } from '../enums/post-status.enum';
import { CreateOrderDto } from './dto/create-order.dto';
import {
  ACTIVE_ORDER_STATUSES,
  ORDER_TRANSITIONS,
  UQ_ORDERS_IDEMPOTENCY_KEY,
} from './orders.constants';
import {
  activeOrderExistsError,
  orderNotFoundError,
  orderPostNotFoundError,
  postNotAvailableError,
  selfPurchaseError,
} from './orders.errors';
import { applyOrderListQuery } from './orders.query';
import {
  assertActionParty,
  assertOrderParty,
  assertTransitionAllowed,
} from './orders.rules';
import { OrderListResult } from './orders.types';

@Injectable()
export class OrdersService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Order) private readonly orders: Repository<Order>,
    @InjectRepository(Post) private readonly posts: Repository<Post>,
    @InjectRepository(OrderStatusHistory)
    private readonly history: Repository<OrderStatusHistory>,
  ) {}

  async create(
    dto: CreateOrderDto,
    buyerId: string,
    idempotencyKey?: string,
  ): Promise<Order> {
    const key = idempotencyKey?.trim() || undefined;

    try {
      return await this.dataSource.transaction((manager) =>
        this.createInTransaction(manager, dto.postId, buyerId, key),
      );
    } catch (err) {
      if (key && uniqueViolationConstraint(err) === UQ_ORDERS_IDEMPOTENCY_KEY) {
        const existing = await this.orders.findOneBy({ idempotencyKey: key });
        if (existing) {
          return existing;
        }
      }
      if (isUniqueViolation(err)) {
        throw activeOrderExistsError();
      }
      throw err;
    }
  }

  async findAll(
    buyerId: string,
    query: PaginationQueryDto,
  ): Promise<OrderListResult> {
    const qb = applyOrderListQuery(
      this.orders.createQueryBuilder('order'),
      buyerId,
      query,
    );
    const [items, total] = await qb.getManyAndCount();
    return { items, meta: toPaginationMeta(query, total) };
  }

  async findOne(orderId: string, userId: string): Promise<Order> {
    const { order, post } = await this.loadOrderWithPost(orderId);
    assertOrderParty(order, post, userId);
    return order;
  }

  async findHistory(
    orderId: string,
    userId: string,
  ): Promise<OrderStatusHistory[]> {
    const { order, post } = await this.loadOrderWithPost(orderId);
    assertOrderParty(order, post, userId);
    return this.history.find({
      where: { orderId },
      order: { createdAt: 'ASC', id: 'ASC' },
    });
  }

  transition(
    orderId: string,
    action: OrderAction,
    userId: string,
  ): Promise<Order> {
    return this.dataSource.transaction(async (manager) => {
      const order = await this.findOrderForUpdate(manager, orderId);
      const post = await this.findPostIncludingRemoved(manager, order.postId);
      assertActionParty(order, post, action, userId);
      assertTransitionAllowed(order, action);

      const rule = ORDER_TRANSITIONS[action];
      const fromStatus = order.status;
      order.status = rule.to;
      await manager.save(order);
      if (rule.postStatus) {
        post.status = rule.postStatus;
        await manager.save(post);
      }
      await manager.save(
        manager.create(OrderStatusHistory, {
          orderId: order.id,
          fromStatus,
          toStatus: rule.to,
          actorId: userId,
        }),
      );
      return order;
    });
  }

  private async loadOrderWithPost(
    orderId: string,
  ): Promise<{ order: Order; post: Post }> {
    const order = await this.orders.findOneBy({ id: orderId });
    if (!order) {
      throw orderNotFoundError(HttpStatus.NOT_FOUND);
    }
    const post = await this.posts.findOneOrFail({
      where: { id: order.postId },
      withDeleted: true,
    });
    return { order, post };
  }

  private async findOrderForUpdate(
    manager: EntityManager,
    orderId: string,
  ): Promise<Order> {
    const order = await manager.findOne(Order, {
      where: { id: orderId },
      lock: { mode: 'pessimistic_write' },
    });
    if (!order) {
      throw orderNotFoundError();
    }
    return order;
  }

  private findPostIncludingRemoved(
    manager: EntityManager,
    postId: string,
  ): Promise<Post> {
    return manager.findOneOrFail(Post, {
      where: { id: postId },
      withDeleted: true,
      lock: { mode: 'pessimistic_write' },
    });
  }

  private async createInTransaction(
    manager: EntityManager,
    postId: string,
    buyerId: string,
    idempotencyKey?: string,
  ): Promise<Order> {
    if (idempotencyKey) {
      const existing = await this.findByIdempotencyKey(manager, idempotencyKey);
      if (existing) {
        return existing;
      }
    }

    const post = await this.findPostForUpdate(manager, postId);
    this.assertBuyerIsNotSeller(post, buyerId);
    this.assertPostIsAvailable(post);
    await this.assertNoActiveOrder(manager, post.id);

    const order = await manager.save(
      manager.create(Order, {
        postId: post.id,
        buyerId,
        amount: post.price,
        status: OrderStatus.Pending,
        idempotencyKey,
      }),
    );
    post.status = PostStatus.Reserved;
    await manager.save(post);
    return order;
  }

  private findByIdempotencyKey(
    manager: EntityManager,
    idempotencyKey: string,
  ): Promise<Order | null> {
    return manager.findOneBy(Order, { idempotencyKey });
  }

  private async findPostForUpdate(
    manager: EntityManager,
    postId: string,
  ): Promise<Post> {
    const post = await manager.findOne(Post, {
      where: { id: postId },
      lock: { mode: 'pessimistic_write' },
    });
    if (!post) {
      throw orderPostNotFoundError();
    }
    return post;
  }

  private assertBuyerIsNotSeller(post: Post, buyerId: string): void {
    if (post.sellerId === buyerId) {
      throw selfPurchaseError();
    }
  }

  private assertPostIsAvailable(post: Post): void {
    if (post.status !== PostStatus.Available) {
      throw postNotAvailableError();
    }
  }

  private async assertNoActiveOrder(
    manager: EntityManager,
    postId: string,
  ): Promise<void> {
    const active = await manager.findOne(Order, {
      where: {
        postId,
        status: In([...ACTIVE_ORDER_STATUSES]),
      },
    });
    if (active) {
      throw activeOrderExistsError();
    }
  }
}
