import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import {
  isUniqueViolation,
  uniqueViolationConstraint,
} from '../common/utils/db-error.util';
import { Order } from '../entities/order.entity';
import { Post } from '../entities/post.entity';
import { OrderStatus } from '../enums/order-status.enum';
import { PostStatus } from '../enums/post-status.enum';
import { CreateOrderDto } from './dto/create-order.dto';
import { QueryOrdersDto } from './dto/query-orders.dto';
import {
  ACTIVE_ORDER_STATUSES,
  UQ_ORDERS_IDEMPOTENCY_KEY,
} from './orders.constants';
import {
  activeOrderExistsError,
  orderPostNotFoundError,
  postNotAvailableError,
  selfPurchaseError,
} from './orders.errors';
import { applyOrderListQuery, toOrderListMeta } from './orders.query';
import { OrderListResult } from './orders.types';

@Injectable()
export class OrdersService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Order) private readonly orders: Repository<Order>,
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
      if (
        key &&
        uniqueViolationConstraint(err) === UQ_ORDERS_IDEMPOTENCY_KEY
      ) {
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
    query: QueryOrdersDto,
  ): Promise<OrderListResult> {
    const qb = applyOrderListQuery(
      this.orders.createQueryBuilder('order'),
      buyerId,
      query,
    );
    const [items, total] = await qb.getManyAndCount();
    return { items, meta: toOrderListMeta(query, total) };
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
