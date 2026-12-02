import { BadRequestException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Post } from '../../entities/post.entity';
import { PostPolicy } from '../../enums/post-policy.enum';
import { UserRole } from '../../enums/user-role.enum';
import type { PostsService } from '../posts.service';
import type { PostRequest } from '../posts.types';
import { PostPolicyGuard } from './post-policy.guard';

describe('PostPolicyGuard', () => {
  const postId = '2b3c4d5e-6f70-4a81-9b2c-3d4e5f607182';
  const post = { id: postId, sellerId: 'owner' } as Post;
  const reflector = new Reflector();
  const postsService = { findOne: jest.fn() };
  const guard = new PostPolicyGuard(
    reflector,
    postsService as unknown as PostsService,
  );

  const contextFor = (req: Partial<PostRequest>): ExecutionContext =>
    ({
      getHandler: () => undefined,
      getClass: () => undefined,
      switchToHttp: () => ({ getRequest: () => req }),
    }) as unknown as ExecutionContext;

  const withPolicy = (policy: PostPolicy | undefined) =>
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(policy);

  beforeEach(() => {
    jest.restoreAllMocks();
    postsService.findOne.mockReset().mockResolvedValue(post);
  });

  it('không có policy thì cho qua, không nạp tin', async () => {
    withPolicy(undefined);

    await expect(guard.canActivate(contextFor({}))).resolves.toBe(true);
    expect(postsService.findOne).not.toHaveBeenCalled();
  });

  it('id sai dạng trả 400 trước khi truy vấn', async () => {
    withPolicy(PostPolicy.OwnerOrAdmin);
    const req = { params: { id: 'khong-phai-uuid' } } as never;

    await expect(guard.canActivate(contextFor(req))).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(postsService.findOne).not.toHaveBeenCalled();
  });

  it('admin được xóa tin người khác và tin được gắn vào request', async () => {
    withPolicy(PostPolicy.OwnerOrAdmin);
    const req = {
      params: { id: postId },
      user: { id: 'admin', email: 'a@x.com', role: UserRole.Admin },
    } as unknown as PostRequest;

    await expect(guard.canActivate(contextFor(req))).resolves.toBe(true);
    expect(req.post).toBe(post);
  });

  it('admin sửa tin người khác bị 403 NOT_POST_OWNER', async () => {
    withPolicy(PostPolicy.Owner);
    const req = {
      params: { id: postId },
      user: { id: 'admin', email: 'a@x.com', role: UserRole.Admin },
    } as unknown as PostRequest;

    await expect(guard.canActivate(contextFor(req))).rejects.toMatchObject({
      code: 'NOT_POST_OWNER',
      status: 403,
    });
  });
});
