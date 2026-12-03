import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { flattenValidationMessages } from '../../common/utils/validation.util';
import { QueryPostsDto } from './query-posts.dto';

describe('QueryPostsDto', () => {
  const messagesOf = async (query: object) =>
    flattenValidationMessages(
      await validate(plainToInstance(QueryPostsDto, query), {
        stopAtFirstError: true,
      }),
    );

  const parsed = (query: object) =>
    plainToInstance(QueryPostsDto, query);

  it('gán mặc định page 1, limit 20, sortBy createdAt, order DESC', () => {
    expect(parsed({})).toMatchObject({
      page: 1,
      limit: 20,
      sortBy: 'createdAt',
      order: 'DESC',
    });
  });

  it('chuyển page và limit từ chuỗi sang số nguyên', () => {
    expect(parsed({ page: '3', limit: '5' })).toMatchObject({
      page: 3,
      limit: 5,
    });
  });

  it('limit 51 bị chặn', async () => {
    await expect(messagesOf({ limit: '51' })).resolves.toEqual([
      'limit must not be greater than 50',
    ]);
  });

  it('page không phải số nguyên bị chặn', async () => {
    await expect(messagesOf({ page: 'abc' })).resolves.toEqual([
      'page must be an integer number',
    ]);
  });

  it('sortBy ngoài danh sách đóng bị chặn', async () => {
    await expect(messagesOf({ sortBy: 'sellerId' })).resolves.toEqual([
      'sortBy must be one of the following values: createdAt, price',
    ]);
  });

  it('minPrice bằng 0 là giá trị hợp lệ', async () => {
    const dto = parsed({ minPrice: '0' });
    expect(dto.minPrice).toBe(0);
    await expect(messagesOf({ minPrice: '0' })).resolves.toEqual([]);
  });

  it('từ khóa quá 100 ký tự bị chặn', async () => {
    await expect(messagesOf({ q: 'a'.repeat(101) })).resolves.toEqual([
      'q must be shorter than or equal to 100 characters',
    ]);
  });
});
