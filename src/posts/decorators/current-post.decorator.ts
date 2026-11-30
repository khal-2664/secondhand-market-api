import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { PostRequest } from '../posts.types';

export const CurrentPost = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext) =>
    ctx.switchToHttp().getRequest<PostRequest>().post,
);
