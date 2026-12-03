import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { flattenValidationMessages } from '../../common/utils/validation.util';
import { CreateOrderDto } from './create-order.dto';

describe('CreateOrderDto', () => {
  const messagesOf = async (body: object) =>
    flattenValidationMessages(
      await validate(plainToInstance(CreateOrderDto, body), {
        stopAtFirstError: true,
      }),
    );

  it('postId hợp lệ không có lỗi', async () => {
    await expect(
      messagesOf({ postId: '2b3c4d5e-6f70-4a81-9b2c-3d4e5f607182' }),
    ).resolves.toEqual([]);
  });

  it('postId sai dạng bị chặn', async () => {
    await expect(messagesOf({ postId: 'khong-phai-uuid' })).resolves.toEqual([
      'postId must be a UUID',
    ]);
  });
});
