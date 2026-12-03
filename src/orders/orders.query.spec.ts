import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { applyOrderListQuery } from './orders.query';

describe('applyOrderListQuery', () => {
  it('chỉ lấy đơn của buyerId, sắp xếp mới nhất và phân trang', () => {
    const builder = {
      where: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      addOrderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
    };
    const query = Object.assign(new PaginationQueryDto(), {
      page: 3,
      limit: 5,
    });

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
