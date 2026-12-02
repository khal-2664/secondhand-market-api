import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ParseUUIDPipe,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PostPolicy } from '../../enums/post-policy.enum';
import { canAccessPost } from '../post-policy';
import { POST_POLICY } from '../posts.constants';
import { notPostOwnerError } from '../posts.errors';
import { PostsService } from '../posts.service';
import type { PostRequest } from '../posts.types';

@Injectable()
export class PostPolicyGuard implements CanActivate {
  private readonly parseId = new ParseUUIDPipe();

  constructor(
    private readonly reflector: Reflector,
    private readonly postsService: PostsService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const policy = this.reflector.getAllAndOverride<PostPolicy | undefined>(
      POST_POLICY,
      [ctx.getHandler(), ctx.getClass()],
    );
    if (!policy) return true;

    const req = ctx.switchToHttp().getRequest<PostRequest>();
    const id = String(req.params.id);
    await this.parseId.transform(id, { type: 'param', data: 'id' });
    const post = await this.postsService.findOne(id);
    if (!req.user || !canAccessPost(policy, post, req.user)) {
      throw notPostOwnerError();
    }
    req.post = post;
    return true;
  }
}
