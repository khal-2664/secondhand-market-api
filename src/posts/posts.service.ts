import { Inject, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CategoriesService } from '../categories/categories.service';
import { PRICE_LIMIT } from '../common/tokens';
import { toPaginationMeta } from '../common/utils/pagination.util';
import { Post } from '../entities/post.entity';
import { PostStatus } from '../enums/post-status.enum';
import { CreatePostDto } from './dto/create-post.dto';
import { QueryPostsDto } from './dto/query-posts.dto';
import { UpdatePostDto } from './dto/update-post.dto';
import {
  postNotFoundError,
  postSoldError,
  priceTooHighError,
} from './posts.errors';
import { applyPostListFilters } from './posts.query';
import { PostListResult } from './posts.types';

@Injectable()
export class PostsService {
  constructor(
    @InjectRepository(Post) private readonly posts: Repository<Post>,
    private readonly categories: CategoriesService,
    @Inject(PRICE_LIMIT) private readonly priceLimit: number,
  ) {}

  async findAll(query: QueryPostsDto): Promise<PostListResult> {
    const qb = applyPostListFilters(
      this.posts.createQueryBuilder('post'),
      query,
    );
    const [items, total] = await qb.getManyAndCount();
    return { items, meta: toPaginationMeta(query, total) };
  }

  async findOne(id: string): Promise<Post> {
    const post = await this.posts.findOneBy({ id });
    if (!post) {
      throw postNotFoundError();
    }
    return post;
  }

  async create(dto: CreatePostDto, sellerId: string): Promise<Post> {
    await this.assertValidInput(dto);
    return this.posts.save(
      this.posts.create({
        title: dto.title,
        description: dto.description,
        price: dto.price,
        categoryId: dto.categoryId,
        sellerId,
        status: PostStatus.Available,
      }),
    );
  }

  async update(post: Post, dto: UpdatePostDto): Promise<Post> {
    if (post.status === PostStatus.Sold) {
      throw postSoldError();
    }
    await this.assertValidInput(dto);
    return this.posts.save(this.posts.merge(post, dto));
  }

  async remove(post: Post): Promise<void> {
    await this.posts.delete({ id: post.id });
  }

  private async assertValidInput(dto: UpdatePostDto): Promise<void> {
    if (dto.price !== undefined && dto.price > this.priceLimit) {
      throw priceTooHighError(this.priceLimit);
    }
    if (dto.categoryId !== undefined) {
      await this.categories.assertExists(dto.categoryId);
    }
  }
}
