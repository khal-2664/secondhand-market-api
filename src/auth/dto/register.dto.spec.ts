import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PASSWORD_RULE_MESSAGE } from '../../common/constants/password';
import { flattenValidationMessages } from '../../common/utils/validation.util';
import { RegisterDto } from './register.dto';

describe('RegisterDto', () => {
  const valid = {
    name: 'Nguyễn Văn A',
    email: 'a@example.com',
    password: 'Wd7$kPz3Lq!e',
  };

  const check = async (body: object) => {
    const dto = plainToInstance(RegisterDto, body);
    const errors = await validate(dto, { stopAtFirstError: true });
    return { dto, messages: flattenValidationMessages(errors) };
  };

  it('body hợp lệ không có lỗi, tên và email được bỏ khoảng trắng', async () => {
    const { dto, messages } = await check({
      ...valid,
      name: '  Nguyễn Văn A ',
      email: ' a@example.com ',
    });

    expect(messages).toEqual([]);
    expect(dto.name).toBe('Nguyễn Văn A');
    expect(dto.email).toBe('a@example.com');
  });

  it('thiếu tên, email sai dạng thì báo lỗi tiếng Việt', async () => {
    const { messages } = await check({ ...valid, name: '  ', email: 'abc' });

    expect(messages).toEqual(['Cần nhập tên', 'Email không hợp lệ']);
  });

  it('tên không phải chuỗi báo đúng lỗi kiểu dữ liệu', async () => {
    const { messages } = await check({ ...valid, name: 123 });

    expect(messages).toEqual(['Tên phải là chuỗi']);
  });

  it.each(['wd7kpz3lqe', 'Wd7kPz3Lqre', 'WD7$KPZ3LQ!E', 'Wd7$kP', undefined])(
    'mật khẩu yếu %s báo đúng quy tắc mật khẩu',
    async (password) => {
      const { messages } = await check({ ...valid, password });

      expect(messages).toEqual([PASSWORD_RULE_MESSAGE]);
    },
  );
});
