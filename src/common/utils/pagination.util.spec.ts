import { toPaginationMeta } from './pagination.util';

describe('toPaginationMeta', () => {
  it('tính totalPages bằng làm tròn lên', () => {
    expect(toPaginationMeta({ page: 2, limit: 5 }, 11)).toEqual({
      page: 2,
      limit: 5,
      total: 11,
      totalPages: 3,
    });
  });

  it('không có phần tử nào thì totalPages bằng 0', () => {
    expect(toPaginationMeta({ page: 1, limit: 20 }, 0).totalPages).toBe(0);
  });
});
