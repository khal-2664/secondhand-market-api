import { QueryOrdersDto } from './dto/query-orders.dto';
import { applyOrderListQuery, toOrderListMeta } from './orders.query';

describe('applyOrderListQuery', () => {
  it('chỉ lấy đơn của buyerId, sắp xếp mới nhất và phân trang', () => {
    const builder = {
      where: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      addOrderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
    };
    const query = Object.assign(new QueryOrdersDto(), { page: 3, limit: 5 });

    applyOrderListQuery(builder as never, 'buyer-1', query);

    expect(builder.where).toHaveBeenCalledWith('order.buyerId = :buyerId', {
      buyerId: 'buyer-1',
    });
    expect(builder.orderBy).toHaveBeenCalledWith('order.createdAt', 'DESC');
    expect(builder.addOrderBy).toHaveBeenCalledWith('order.id', 'DESC');
    expect(builder.skip).toHaveBeenCalledWith(10);
    expect(builder.take).toHaveBeenCalledWith(5);
  });
});

describe('toOrderListMeta', () => {
  it('tính totalPages theo tổng số đơn', () => {
    const query = Object.assign(new QueryOrdersDto(), { page: 2, limit: 5 });
    expect(toOrderListMeta(query, 11)).toEqual({
      page: 2,
      limit: 5,
      total: 11,
      totalPages: 3,
    });
  });
});
