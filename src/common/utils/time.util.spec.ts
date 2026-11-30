import { expiresInToMs } from './time.util';

describe('time.util', () => {
  it.each([
    ['30s', 30_000],
    ['15m', 900_000],
    ['2h', 7_200_000],
    ['7d', 604_800_000],
  ])('expiresInToMs(%s) = %d', (value, expected) => {
    expect(expiresInToMs(value)).toBe(expected);
  });

  it('sai định dạng thì ném lỗi tiếng Việt', () => {
    expect(() => expiresInToMs('15min')).toThrow(
      'Định dạng thời gian hết hạn không hợp lệ: 15min',
    );
  });
});
