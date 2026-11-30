import { isStrongPassword } from './password.util';

describe('password.util', () => {
  it('mật khẩu đủ chữ hoa, chữ thường, số, ký tự đặc biệt và độ dài là mạnh', () => {
    expect(isStrongPassword('<L:IS6zXxH1)')).toBe(true);
  });

  it.each([
    ['ngắn hơn 8 ký tự', '<L:I6z'],
    ['thiếu chữ hoa', '<l:is6zxxh1)'],
    ['thiếu chữ thường', '<L:IS6ZXXH1)'],
    ['thiếu chữ số', '<L:ISrzXxHq)'],
    ['thiếu ký tự đặc biệt', 'LkIS6zXxH1'],
  ])('%s là yếu', (_case, password) => {
    expect(isStrongPassword(password)).toBe(false);
  });
});
