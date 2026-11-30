import { isStrongPassword } from './password.util';

describe('password.util', () => {
  it('mật khẩu đủ chữ hoa, chữ thường, số, ký tự đặc biệt và độ dài là mạnh', () => {
    expect(isStrongPassword('Matkhau@123')).toBe(true);
  });

  it.each([
    ['ngắn hơn 8 ký tự', 'Mk@1'],
    ['thiếu chữ hoa', 'matkhau@123'],
    ['thiếu chữ thường', 'MATKHAU@123'],
    ['thiếu chữ số', 'Matkhau@abc'],
    ['thiếu ký tự đặc biệt', 'Matkhau123'],
  ])('%s là yếu', (_case, password) => {
    expect(isStrongPassword(password)).toBe(false);
  });
});
