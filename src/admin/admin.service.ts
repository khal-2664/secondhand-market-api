import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, IsNull, Repository } from 'typeorm';
import { Post } from '../entities/post.entity';
import { RefreshToken } from '../entities/refresh-token.entity';
import { User } from '../entities/user.entity';
import { postNotFoundError } from '../posts/posts.errors';
import { userNotFoundError } from '../users/users.errors';

@Injectable()
export class AdminService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Post) private readonly posts: Repository<Post>,
  ) {}

  async removePost(id: string): Promise<void> {
    const result = await this.posts.softDelete({ id });
    if (!result.affected) {
      throw postNotFoundError();
    }
  }

  async findPostIncludingRemoved(id: string): Promise<Post> {
    const post = await this.posts.findOne({
      where: { id },
      withDeleted: true,
    });
    if (!post) {
      throw postNotFoundError();
    }
    return post;
  }

  lockUser(id: string): Promise<User> {
    return this.dataSource.transaction(async (manager) => {
      const user = await manager.findOneBy(User, { id });
      if (!user) {
        throw userNotFoundError();
      }
      if (!user.lockedAt) {
        user.lockedAt = new Date();
        await manager.save(user);
      }
      await this.revokeRefreshTokens(manager, id);
      return user;
    });
  }

  private async revokeRefreshTokens(
    manager: EntityManager,
    userId: string,
  ): Promise<void> {
    await manager.update(
      RefreshToken,
      { userId, revokedAt: IsNull() },
      { revokedAt: new Date() },
    );
  }
}
