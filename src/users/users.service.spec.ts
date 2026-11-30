import { HttpStatus } from '@nestjs/common';
import { instanceToPlain } from 'class-transformer';
import { User } from '../entities/user.entity';
import { UsersService } from './users.service';

describe('UsersService', () => {
  const users = { find: jest.fn(), findOneBy: jest.fn() };
  let service: UsersService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new UsersService(users as never);
  });

  it('không có người dùng trả 404 USER_NOT_FOUND', async () => {
    users.findOneBy.mockResolvedValue(null);

    await expect(service.findOne('u9')).rejects.toMatchObject({
      code: 'USER_NOT_FOUND',
      status: HttpStatus.NOT_FOUND,
    });
  });

  it('entity User khi serialize không còn passwordHash', async () => {
    const user = Object.assign(new User(), {
      id: 'u1',
      name: 'An',
      email: 'an@example.com',
      passwordHash: 'hash',
    });
    users.findOneBy.mockResolvedValue(user);

    const plain = instanceToPlain(await service.findOne('u1'));

    expect(plain).toMatchObject({ id: 'u1', email: 'an@example.com' });
    expect(plain).not.toHaveProperty('passwordHash');
  });
});
