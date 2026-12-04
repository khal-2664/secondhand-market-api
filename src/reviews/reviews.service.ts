import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { isUniqueViolation } from '../common/utils/db-error.util';
import { toPaginationMeta } from '../common/utils/pagination.util';
import { Order } from '../entities/order.entity';
import { Post } from '../entities/post.entity';
import { Review } from '../entities/review.entity';
import { User } from '../entities/user.entity';
import { orderNotFoundError } from '../orders/orders.errors';
import { userNotFoundError } from '../users/users.errors';
import { CreateReviewDto } from './dto/create-review.dto';
import { alreadyReviewedError } from './reviews.errors';
import { applyReviewListQuery } from './reviews.query';
import { recalculateRating } from './reviews.rating';
import { assertOrderCompleted, assertReviewerIsBuyer } from './reviews.rules';
import { ReviewListResult } from './reviews.types';

@Injectable()
export class ReviewsService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Review) private readonly reviews: Repository<Review>,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  async create(dto: CreateReviewDto, reviewerId: string): Promise<Review> {
    try {
      return await this.dataSource.transaction((manager) =>
        this.createInTransaction(manager, dto, reviewerId),
      );
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw alreadyReviewedError();
      }
      throw err;
    }
  }

  async findByUser(
    userId: string,
    query: PaginationQueryDto,
  ): Promise<ReviewListResult> {
    if (!(await this.users.existsBy({ id: userId }))) {
      throw userNotFoundError();
    }
    const qb = applyReviewListQuery(
      this.reviews.createQueryBuilder('review'),
      userId,
      query,
    );
    const [items, total] = await qb.getManyAndCount();
    return { items, meta: toPaginationMeta(query, total) };
  }

  private async createInTransaction(
    manager: EntityManager,
    dto: CreateReviewDto,
    reviewerId: string,
  ): Promise<Review> {
    const order = await this.findOrderForUpdate(manager, dto.orderId);
    assertReviewerIsBuyer(order, reviewerId);
    assertOrderCompleted(order);
    if (await manager.existsBy(Review, { orderId: order.id })) {
      throw alreadyReviewedError();
    }

    const post = await manager.findOneOrFail(Post, {
      where: { id: order.postId },
      withDeleted: true,
    });
    await this.lockSellerForUpdate(manager, post.sellerId);
    const review = await manager.save(
      manager.create(Review, {
        orderId: order.id,
        reviewerId,
        revieweeId: post.sellerId,
        stars: dto.stars,
        comment: dto.comment ?? null,
      }),
    );
    await recalculateRating(manager, post.sellerId);
    return review;
  }

  private async lockSellerForUpdate(
    manager: EntityManager,
    sellerId: string,
  ): Promise<void> {
    const seller = await manager.findOne(User, {
      where: { id: sellerId },
      lock: { mode: 'pessimistic_write' },
    });
    if (!seller) {
      throw userNotFoundError();
    }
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
      throw orderNotFoundError(HttpStatus.BAD_REQUEST);
    }
    return order;
  }
}
