import { CategoriesService } from './categories.service';

describe('CategoriesService', () => {
  const categories = { find: jest.fn(), existsBy: jest.fn() };
  let service: CategoriesService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new CategoriesService(categories as never);
  });

  it('lấy danh mục sắp xếp theo tên', async () => {
    categories.find.mockResolvedValue([]);

    await service.findAll();

    expect(categories.find).toHaveBeenCalledWith({ order: { name: 'ASC' } });
  });

  it('danh mục tồn tại thì không ném lỗi', async () => {
    categories.existsBy.mockResolvedValue(true);

    await expect(service.assertExists('c1')).resolves.toBeUndefined();
    expect(categories.existsBy).toHaveBeenCalledWith({ id: 'c1' });
  });

  it('danh mục không tồn tại trả 400 CATEGORY_NOT_FOUND', async () => {
    categories.existsBy.mockResolvedValue(false);

    await expect(service.assertExists('c1')).rejects.toMatchObject({
      code: 'CATEGORY_NOT_FOUND',
      status: 400,
    });
  });
});
