import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { flattenValidationMessages } from '../../common/utils/validation.util';
import { LoginDto } from './login.dto';

describe('LoginDto', () => {
  it('thiếu email và mật khẩu thì báo lỗi tiếng Việt', async () => {
    const errors = await validate(plainToInstance(LoginDto, {}), {
      stopAtFirstError: true,
    });

    expect(flattenValidationMessages(errors)).toEqual([
      'Cần nhập email',
      'Cần nhập mật khẩu',
    ]);
  });
});
