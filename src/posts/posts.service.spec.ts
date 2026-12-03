import { HttpStatus } from '@nestjs/common';
import { Post } from '../entities/post.entity';
import { PostStatus } from '../enums/post-status.enum';
import { QueryPostsDto } from './dto/query-posts.dto';
import { PostsService } from './posts.service';

describe('PostsService', () => {
  const posts = {
    find: jest.fn(),
    findOneBy: jest.fn(),
    createQueryBuilder: jest.fn(),
    create: jest.fn((data: Partial<Post>) => data),
    merge: jest.fn((post: Post, dto: Partial<Post>) =>
      Object.assign({}, post, dto),
    ),
    save: jest.fn(async (data: Partial<Post>) => ({ id: 'p1', ...data })),
    delete: jest.fn(),
  };
  const categories = { assertExists: jest.fn() };
  const priceLimit = 100_000_000;
  const dto = {
    title: 'Xe đạp',
    description: 'Còn mới',
    price: 1_500_000,
    categoryId: 'c1',
  };
  const makePost = (overrides: Partial<Post> = {}): Post =>
    Object.assign(
      {
        id: 'p1',
        sellerId: 'u1',
        status: PostStatus.Available,
        price: 1_500_000,
      },
      overrides,
    ) as Post;
  const post = makePost();
  let service: PostsService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new PostsService(posts as never, categories as never, priceLimit);
  });

  it('tạo tin lấy sellerId từ tham số và đặt trạng thái available', async () => {
    const result = await service.create(dto, 'u1');

    expect(categories.assertExists).toHaveBeenCalledWith('c1');
    expect(posts.create).toHaveBeenCalledWith({
      ...dto,
      sellerId: 'u1',
      status: PostStatus.Available,
    });
    expect(result).toMatchObject({ sellerId: 'u1', status: 'available' });
  });

  it('giá vượt MAX_PRICE trả 400 PRICE_TOO_HIGH', async () => {
    await expect(
      service.create({ ...dto, price: priceLimit + 1 }, 'u1'),
    ).rejects.toMatchObject({
      code: 'PRICE_TOO_HIGH',
      status: HttpStatus.BAD_REQUEST,
    });
    expect(posts.save).not.toHaveBeenCalled();
  });

  it('không tìm thấy tin trả 404 POST_NOT_FOUND', async () => {
    posts.findOneBy.mockResolvedValue(null);

    await expect(service.findOne('p9')).rejects.toMatchObject({
      code: 'POST_NOT_FOUND',
      status: HttpStatus.NOT_FOUND,
    });
  });

  it('sửa tin, danh mục mới được kiểm tồn tại', async () => {
    const result = await service.update(post, {
      price: 2_000_000,
      categoryId: 'c2',
    });

    expect(categories.assertExists).toHaveBeenCalledWith('c2');
    expect(result.price).toBe(2_000_000);
  });

  it('tin đã bán thì không sửa được, trả 403 POST_SOLD', async () => {
    await expect(
      service.update(makePost({ status: PostStatus.Sold }), { price: 1 }),
    ).rejects.toMatchObject({
      code: 'POST_SOLD',
      status: HttpStatus.FORBIDDEN,
    });
    expect(posts.save).not.toHaveBeenCalled();
  });

  it('xóa tin theo id của tin đã nạp', async () => {
    await service.remove(post);

    expect(posts.delete).toHaveBeenCalledWith({ id: 'p1' });
  });

  it('findAll dùng getManyAndCount và trả items kèm meta phân trang', async () => {
    const items = [makePost({ id: 'a' }), makePost({ id: 'b' })];
    const qb = {
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      addOrderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockResolvedValue([items, 12]),
    };
    posts.createQueryBuilder.mockReturnValue(qb);

    const result = await service.findAll(
      Object.assign(new QueryPostsDto(), { page: 3, limit: 5 }),
    );

    expect(posts.createQueryBuilder).toHaveBeenCalledWith('post');
    expect(qb.skip).toHaveBeenCalledWith(10);
    expect(qb.take).toHaveBeenCalledWith(5);
    expect(result).toEqual({
      items,
      meta: { page: 3, limit: 5, total: 12, totalPages: 3 },
    });
  });
});
