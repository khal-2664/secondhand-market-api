import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { flattenValidationMessages } from '../../common/utils/validation.util';
import { CreateReviewDto } from './create-review.dto';

describe('CreateReviewDto', () => {
  const orderId = '5c1d2e3f-4a5b-4c6d-8e7f-90a1b2c3d4e5';
  const messagesOf = async (body: object) =>
    flattenValidationMessages(
      await validate(plainToInstance(CreateReviewDto, body), {
        stopAtFirstError: true,
      }),
    );

  it('đủ orderId và stars, bỏ comment vẫn hợp lệ', async () => {
    await expect(messagesOf({ orderId, stars: 4 })).resolves.toEqual([]);
  });

  it.each([1, 3, 5])('stars %d hợp lệ', async (stars) => {
    await expect(messagesOf({ orderId, stars })).resolves.toEqual([]);
  });

  it('stars bằng 6 trả thông điệp vượt tối đa', async () => {
    await expect(messagesOf({ orderId, stars: 6 })).resolves.toEqual([
      'stars must not be greater than 5',
    ]);
  });

  it('stars bằng 0 trả thông điệp dưới tối thiểu', async () => {
    await expect(messagesOf({ orderId, stars: 0 })).resolves.toEqual([
      'stars must not be less than 1',
    ]);
  });

  it('stars không phải số nguyên bị chặn', async () => {
    await expect(messagesOf({ orderId, stars: 3.5 })).resolves.toEqual([
      'stars must be an integer number',
    ]);
  });

  it('thiếu stars bị chặn', async () => {
    await expect(messagesOf({ orderId })).resolves.not.toEqual([]);
  });

  it('orderId sai dạng bị chặn', async () => {
    await expect(
      messagesOf({ orderId: 'khong-phai-uuid', stars: 5 }),
    ).resolves.toEqual(['orderId must be a UUID']);
  });

  it('comment dài hơn 500 ký tự bị chặn', async () => {
    await expect(
      messagesOf({ orderId, stars: 5, comment: 'a'.repeat(501) }),
    ).resolves.toEqual([
      'comment must be shorter than or equal to 500 characters',
    ]);
  });

  it('comment đúng 500 ký tự hợp lệ', async () => {
    await expect(
      messagesOf({ orderId, stars: 5, comment: 'a'.repeat(500) }),
    ).resolves.toEqual([]);
  });

  it('revieweeId gửi từ client bị từ chối vì không nằm trong DTO', async () => {
    const dto = plainToInstance(CreateReviewDto, {
      orderId,
      stars: 5,
      revieweeId: 'khac',
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(flattenValidationMessages(errors)).toEqual([
      'property revieweeId should not exist',
    ]);
  });
});
