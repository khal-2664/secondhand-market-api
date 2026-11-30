import { sha256 } from './hash.util';

describe('hash.util', () => {
  it('sha256 trả chuỗi hex 64 ký tự, cùng đầu vào cùng kết quả', () => {
    expect(sha256('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
    expect(sha256('abc')).toBe(sha256('abc'));
  });
});
