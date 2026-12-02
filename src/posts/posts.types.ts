import type { AuthRequest } from '../auth/auth.types';
import type { Post } from '../entities/post.entity';

export interface PostRequest extends AuthRequest {
  post?: Post;
}

export type PostListMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export type PostListResult = {
  items: Post[];
  meta: PostListMeta;
};
