import { HttpStatus } from '@nestjs/common';
import { IsNull } from 'typeorm';
import { RefreshToken } from '../entities/refresh-token.entity';
import { User } from '../entities/user.entity';
import { AdminService } from './admin.service';

describe('AdminService', () => {
  const manager = {
    findOneBy: jest.fn(),
    save: jest.fn(async (data: object) => data),
    update: jest.fn(),
  };
  const dataSource = {
    transaction: jest.fn(async (work: (m: typeof manager) => unknown) =>
      work(manager),
    ),
  };
  const posts = { softDelete: jest.fn(), findOne: jest.fn() };

  let service: AdminService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new AdminService(dataSource as never, posts as never);
  });

  describe('removePost', () => {
    it('gỡ tin bằng xóa mềm', async () => {
      posts.softDelete.mockResolvedValue({ affected: 1 });

      await expect(service.removePost('post-1')).resolves.toBeUndefined();

      expect(posts.softDelete).toHaveBeenCalledWith({ id: 'post-1' });
    });

    it('tin không có hoặc đã gỡ trả 404 POST_NOT_FOUND', async () => {
      posts.softDelete.mockResolvedValue({ affected: 0 });

      await expect(service.removePost('post-x')).rejects.toMatchObject({
        code: 'POST_NOT_FOUND',
        status: HttpStatus.NOT_FOUND,
      });
    });
  });

  describe('findPostIncludingRemoved', () => {
    it('đọc cả tin đã gỡ bằng withDeleted', async () => {
      posts.findOne.mockResolvedValue({ id: 'post-1' });

      await service.findPostIncludingRemoved('post-1');

      expect(posts.findOne).toHaveBeenCalledWith({
        where: { id: 'post-1' },
        withDeleted: true,
      });
    });

    it('không có dòng nào trả 404 POST_NOT_FOUND', async () => {
      posts.findOne.mockResolvedValue(null);

      await expect(
        service.findPostIncludingRemoved('post-x'),
      ).rejects.toMatchObject({ code: 'POST_NOT_FOUND' });
    });
  });

  describe('lockUser', () => {
    it('ghi lockedAt và thu hồi mọi refresh token còn hiệu lực', async () => {
      const user = { id: 'u1', lockedAt: null } as User;
      manager.findOneBy.mockResolvedValue(user);

      const result = await service.lockUser('u1');

      expect(result.lockedAt).toBeInstanceOf(Date);
      expect(manager.save).toHaveBeenCalledWith(user);
      expect(manager.update).toHaveBeenCalledWith(
        RefreshToken,
        { userId: 'u1', revokedAt: IsNull() },
        { revokedAt: expect.any(Date) },
      );
    });

    it('khóa lại tài khoản đã khóa giữ nguyên mốc thời gian cũ', async () => {
      const lockedAt = new Date('2026-12-01T00:00:00Z');
      manager.findOneBy.mockResolvedValue({ id: 'u1', lockedAt });

      const result = await service.lockUser('u1');

      expect(result.lockedAt).toBe(lockedAt);
      expect(manager.save).not.toHaveBeenCalled();
    });

    it('người dùng không có thật trả 404 USER_NOT_FOUND', async () => {
      manager.findOneBy.mockResolvedValue(null);

      await expect(service.lockUser('u-x')).rejects.toMatchObject({
        code: 'USER_NOT_FOUND',
        status: HttpStatus.NOT_FOUND,
      });
      expect(manager.update).not.toHaveBeenCalled();
    });
  });
});
