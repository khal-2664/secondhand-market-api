import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { flattenValidationMessages } from '../../common/utils/validation.util';
import { CreatePostDto } from './create-post.dto';

describe('CreatePostDto', () => {
  const valid = {
    title: 'Xe đạp',
    description: 'Còn mới',
    price: 1_500_000,
    categoryId: '2b3c4d5e-6f70-4a81-9b2c-3d4e5f607182',
  };

  const messagesOf = async (body: object) =>
    flattenValidationMessages(
      await validate(plainToInstance(CreatePostDto, body), {
        stopAtFirstError: true,
      }),
    );

  it('body hợp lệ không có lỗi', async () => {
    await expect(messagesOf(valid)).resolves.toEqual([]);
  });

  it('giá âm vi phạm QT5', async () => {
    await expect(messagesOf({ ...valid, price: -5 })).resolves.toEqual([
      'price must not be less than 1',
    ]);
  });

  it('tiêu đề rỗng, giá lẻ, categoryId sai dạng đều bị chặn', async () => {
    await expect(
      messagesOf({ ...valid, title: '   ', price: 1.5, categoryId: 'abc' }),
    ).resolves.toEqual([
      'title should not be empty',
      'price must be an integer number',
      'categoryId must be a UUID',
    ]);
  });

  it('tiêu đề quá 200 ký tự bị chặn', async () => {
    await expect(
      messagesOf({ ...valid, title: 'a'.repeat(201) }),
    ).resolves.toEqual([
      'title must be shorter than or equal to 200 characters',
    ]);
  });
});
