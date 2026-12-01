import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { flattenValidationMessages } from '../../common/utils/validation.util';
import { UpdatePostDto } from './update-post.dto';

describe('UpdatePostDto', () => {
  const messagesOf = async (body: object) =>
    flattenValidationMessages(
      await validate(plainToInstance(UpdatePostDto, body), {
        stopAtFirstError: true,
      }),
    );

  it('body rỗng hoặc chỉ gửi một field hợp lệ không có lỗi', async () => {
    await expect(messagesOf({})).resolves.toEqual([]);
    await expect(messagesOf({ price: 2_000_000 })).resolves.toEqual([]);
  });

  it.each(['title', 'description', 'price', 'categoryId'])(
    '%s là null bị chặn',
    async (field) => {
      const messages = await messagesOf({ [field]: null });
      expect(messages).toHaveLength(1);
      expect(messages[0]).toContain(field);
    },
  );
});
