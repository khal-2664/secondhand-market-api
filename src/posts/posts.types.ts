import type { AuthRequest } from '../auth/auth.types';
import type { PaginationMeta } from '../common/utils/pagination.util';
import type { Post } from '../entities/post.entity';

export interface PostRequest extends AuthRequest {
  post?: Post;
}

export type PostListResult = {
  items: Post[];
  meta: PaginationMeta;
};
