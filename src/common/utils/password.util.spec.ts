import { isStrongPassword } from './password.util';

describe('password.util', () => {
  it('mật khẩu đủ chữ hoa, chữ thường, số, ký tự đặc biệt và độ dài là mạnh', () => {
    expect(isStrongPassword('Wd7$kPz3Lq!e')).toBe(true);
  });

  it.each([
    ['ngắn hơn 8 ký tự', 'Wd7$kP'],
    ['thiếu chữ hoa', 'wd7$kpz3lq!e'],
    ['thiếu chữ thường', 'WD7$KPZ3LQ!E'],
    ['thiếu chữ số', 'Wdx$kPzyLq!e'],
    ['thiếu ký tự đặc biệt', 'Wd7kPz3Lqre'],
  ])('%s là yếu', (_case, password) => {
    expect(isStrongPassword(password)).toBe(false);
  });
});
