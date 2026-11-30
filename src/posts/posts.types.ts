import type { AuthRequest } from '../auth/auth.types';
import type { Post } from '../entities/post.entity';

export interface PostRequest extends AuthRequest {
  post?: Post;
}
