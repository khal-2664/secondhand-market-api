import { Inject, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CategoriesService } from '../categories/categories.service';
import { PRICE_LIMIT } from '../common/tokens';
import { Post } from '../entities/post.entity';
import { PostStatus } from '../enums/post-status.enum';
import { CreatePostDto } from './dto/create-post.dto';
import { UpdatePostDto } from './dto/update-post.dto';
import {
  notPostOwnerError,
  postNotFoundError,
  postSoldError,
  priceTooHighError,
} from './posts.errors';

@Injectable()
export class PostsService {
  constructor(
    @InjectRepository(Post) private readonly posts: Repository<Post>,
    private readonly categories: CategoriesService,
    @Inject(PRICE_LIMIT) private readonly priceLimit: number,
  ) {}

  findAll(): Promise<Post[]> {
    return this.posts.find({ order: { createdAt: 'DESC' } });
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

  async update(id: string, dto: UpdatePostDto, userId: string): Promise<Post> {
    const post = await this.findOne(id);
    this.assertOwner(post, userId);
    if (post.status === PostStatus.Sold) {
      throw postSoldError();
    }
    await this.assertValidInput(dto);
    return this.posts.save(this.posts.merge(post, dto));
  }

  async remove(id: string, userId: string): Promise<void> {
    const post = await this.findOne(id);
    this.assertOwner(post, userId);
    await this.posts.delete({ id: post.id });
  }

  private assertOwner(post: Post, userId: string): void {
    if (post.sellerId !== userId) {
      throw notPostOwnerError();
    }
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
