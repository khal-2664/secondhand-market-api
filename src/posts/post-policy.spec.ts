import type { JwtPayload } from '../auth/auth.types';
import type { Post } from '../entities/post.entity';
import { PostPolicy } from '../enums/post-policy.enum';
import { UserRole } from '../enums/user-role.enum';
import { canAccessPost } from './post-policy';

describe('canAccessPost', () => {
  const post = { id: 'p1', sellerId: 'owner' } as Post;
  const user = (id: string, role: UserRole): JwtPayload => ({
    id,
    email: `${id}@example.com`,
    role,
  });

  it.each([
    [PostPolicy.Owner, user('owner', UserRole.Member), true],
    [PostPolicy.Owner, user('other', UserRole.Member), false],
    [PostPolicy.Owner, user('admin', UserRole.Admin), false],
    [PostPolicy.OwnerOrAdmin, user('owner', UserRole.Member), true],
    [PostPolicy.OwnerOrAdmin, user('other', UserRole.Member), false],
    [PostPolicy.OwnerOrAdmin, user('admin', UserRole.Admin), true],
  ])('policy %s, người dùng %o => %s', (policy, currentUser, expected) => {
    expect(canAccessPost(policy, post, currentUser)).toBe(expected);
  });
});
