import { QueryPostsDto } from './dto/query-posts.dto';
import { applyPostListFilters, toPostListMeta } from './posts.query';

describe('applyPostListFilters', () => {
  const qb = () => {
    const builder = {
      andWhere: jest.fn(),
      orderBy: jest.fn(),
      addOrderBy: jest.fn(),
      skip: jest.fn(),
      take: jest.fn(),
    };
    builder.andWhere.mockReturnValue(builder);
    builder.orderBy.mockReturnValue(builder);
    builder.addOrderBy.mockReturnValue(builder);
    builder.skip.mockReturnValue(builder);
    builder.take.mockReturnValue(builder);
    return builder;
  };

  const query = (overrides: Partial<QueryPostsDto> = {}) =>
    Object.assign(new QueryPostsDto(), overrides);

  it('không ghép WHERE khi không có bộ lọc, vẫn sắp xếp và phân trang', () => {
    const builder = qb();

    applyPostListFilters(builder as never, query({ page: 3, limit: 5 }));

    expect(builder.andWhere).not.toHaveBeenCalled();
    expect(builder.orderBy).toHaveBeenCalledWith('post.createdAt', 'DESC');
    expect(builder.addOrderBy).toHaveBeenCalledWith('post.id', 'DESC');
    expect(builder.skip).toHaveBeenCalledWith(10);
    expect(builder.take).toHaveBeenCalledWith(5);
  });

  it('minPrice bằng 0 vẫn được ghép vào điều kiện giá', () => {
    const builder = qb();

    applyPostListFilters(builder as never, query({ minPrice: 0 }));

    expect(builder.andWhere).toHaveBeenCalledWith('post.price >= :minPrice', {
      minPrice: 0,
    });
  });

  it('ghép danh mục, khoảng giá, từ khóa và sắp xếp theo giá tăng dần', () => {
    const builder = qb();

    applyPostListFilters(
      builder as never,
      query({
        categoryId: 'c1',
        minPrice: 1_000_000,
        maxPrice: 1_100_000,
        q: 'Wave',
        sortBy: 'price',
        order: 'ASC',
        page: 1,
        limit: 20,
      }),
    );

    expect(builder.andWhere).toHaveBeenCalledWith(
      'post.categoryId = :categoryId',
      { categoryId: 'c1' },
    );
    expect(builder.andWhere).toHaveBeenCalledWith('post.price >= :minPrice', {
      minPrice: 1_000_000,
    });
    expect(builder.andWhere).toHaveBeenCalledWith('post.price <= :maxPrice', {
      maxPrice: 1_100_000,
    });
    expect(builder.andWhere).toHaveBeenCalledWith('post.title ILIKE :keyword', {
      keyword: '%Wave%',
    });
    expect(builder.orderBy).toHaveBeenCalledWith('post.price', 'ASC');
    expect(builder.addOrderBy).toHaveBeenCalledWith('post.id', 'ASC');
  });
});

describe('toPostListMeta', () => {
  it('tính totalPages theo tổng số bản ghi', () => {
    const query = Object.assign(new QueryPostsDto(), { page: 3, limit: 5 });
    expect(toPostListMeta(query, 12)).toEqual({
      page: 3,
      limit: 5,
      total: 12,
      totalPages: 3,
    });
  });
});
