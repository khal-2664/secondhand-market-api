import {
  normalizeEmail,
  toStringOrEmpty,
  toTrimmedString,
} from './string.util';

describe('string.util', () => {
  it('toStringOrEmpty giữ nguyên chuỗi, giá trị khác chuỗi trả rỗng', () => {
    expect(toStringOrEmpty(' abc ')).toBe(' abc ');
    expect(toStringOrEmpty(123)).toBe('');
    expect(toStringOrEmpty(undefined)).toBe('');
  });

  it('toTrimmedString bỏ khoảng trắng hai đầu', () => {
    expect(toTrimmedString('  An  ')).toBe('An');
    expect(toTrimmedString(null)).toBe('');
  });

  it('normalizeEmail bỏ khoảng trắng và chuyển chữ thường', () => {
    expect(normalizeEmail(' An@Example.COM ')).toBe('an@example.com');
    expect(normalizeEmail(undefined)).toBe('');
  });
});
