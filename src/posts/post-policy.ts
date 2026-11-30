import type { JwtPayload } from '../auth/auth.types';
import type { Post } from '../entities/post.entity';
import { PostPolicy } from '../enums/post-policy.enum';
import { UserRole } from '../enums/user-role.enum';

export function canAccessPost(
  policy: PostPolicy,
  post: Post,
  user: JwtPayload,
): boolean {
  const isOwner = post.sellerId === user.id;
  if (policy === PostPolicy.Owner) {
    return isOwner;
  }
  return isOwner || user.role === UserRole.Admin;
}
