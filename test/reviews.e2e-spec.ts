import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from './../src/app.module';
import { setupApp } from './../src/app.setup';

describe('Reviews (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  const stamp = Date.now();
  const password = 'Hm6&cWq3Zv@d';
  const emails = {
    seller: `e2e.rv.seller.${stamp}@example.com`,
    ratedSeller: `e2e.rv.rated.${stamp}@example.com`,
    buyer: `e2e.rv.buyer.${stamp}@example.com`,
    other: `e2e.rv.other.${stamp}@example.com`,
    raceSeller: `e2e.rv.race.${stamp}@example.com`,
  };
  type Who = keyof typeof emails;
  const tokens = {} as Record<Who, string>;
  const ids = {} as Record<Who, string>;
  let categoryId = '';

  const server = () => app.getHttpServer();
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
  const placeOrder = async (sellerToken: string, buyerToken = tokens.buyer) => {
    const post = await request(server())
      .post('/v1/posts')
      .set(auth(sellerToken))
      .send({
        title: 'Máy xay sinh tố còn mới',
        description: 'Dùng được vài lần, đủ phụ kiện',
        price: 900_000,
        categoryId,
      })
      .expect(201);
    const order = await request(server())
      .post('/v1/orders')
      .set(auth(buyerToken))
      .send({ postId: post.body.data.id })
      .expect(201);
    return order.body.data.id as string;
  };
  const completeOrder = async (
    sellerToken: string,
    buyerToken = tokens.buyer,
  ) => {
    const orderId = await placeOrder(sellerToken, buyerToken);
    await request(server())
      .patch(`/v1/orders/${orderId}/confirm`)
      .set(auth(sellerToken))
      .expect(200);
    await request(server())
      .patch(`/v1/orders/${orderId}/complete`)
      .set(auth(buyerToken))
      .expect(200);
    return orderId;
  };
  const review = (token: string, body: object) =>
    request(server()).post('/v1/reviews').set(auth(token)).send(body);
  const ratingOf = async (userId: string) => {
    const rows: { rating: string; review_count: number }[] =
      await dataSource.query(
        'SELECT rating, review_count FROM users WHERE id = $1',
        [userId],
      );
    return { rating: Number(rows[0].rating), count: rows[0].review_count };
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    setupApp(app);
    await app.init();
    dataSource = app.get(DataSource);

    for (const who of Object.keys(emails) as Who[]) {
      const res = await request(server())
        .post('/v1/auth/register')
        .send({ name: `E2E ${who}`, email: emails[who], password })
        .expect(201);
      ids[who] = res.body.id;
    }
    for (const who of Object.keys(emails) as Who[]) {
      const res = await request(server())
        .post('/v1/auth/login')
        .send({ email: emails[who], password })
        .expect(200);
      tokens[who] = res.body.accessToken;
    }
    const [category]: { id: string }[] = await dataSource.query(
      'SELECT id FROM categories ORDER BY name ASC LIMIT 1',
    );
    categoryId = category.id;
  });

  afterAll(async () => {
    const list = Object.values(emails);
    const userIds = 'SELECT id FROM users WHERE email = ANY($1)';
    const sellerPosts = `SELECT id FROM posts WHERE seller_id IN (${userIds})`;
    await dataSource.query(
      `DELETE FROM reviews WHERE reviewee_id IN (${userIds})`,
      [list],
    );
    await dataSource.query(
      `DELETE FROM order_status_history WHERE order_id IN (SELECT id FROM orders WHERE post_id IN (${sellerPosts}))`,
      [list],
    );
    await dataSource.query(
      `DELETE FROM orders WHERE post_id IN (${sellerPosts})`,
      [list],
    );
    await dataSource.query(
      `DELETE FROM posts WHERE seller_id IN (${userIds})`,
      [list],
    );
    await dataSource.query(
      `DELETE FROM refresh_tokens WHERE user_id IN (${userIds})`,
      [list],
    );
    await dataSource.query(`DELETE FROM users WHERE email = ANY($1)`, [list]);
    await app.close();
  });

  it('không token trả 401', async () => {
    await request(server())
      .post('/v1/reviews')
      .send({ orderId: '0b6f2c1e-8d3a-4c57-9a41-5e7d2f9a6b10', stars: 5 })
      .expect(401);
  });

  it('đơn không có thật trả 400 ORDER_NOT_FOUND', async () => {
    const res = await review(tokens.buyer, {
      orderId: '0b6f2c1e-8d3a-4c57-9a41-5e7d2f9a6b10',
      stars: 5,
    }).expect(400);

    expect(res.body.code).toBe('ORDER_NOT_FOUND');
  });

  it('đơn pending trả 409 QT6_ORDER_NOT_COMPLETED', async () => {
    const orderId = await placeOrder(tokens.seller);

    const res = await review(tokens.buyer, { orderId, stars: 5 }).expect(409);

    expect(res.body.code).toBe('QT6_ORDER_NOT_COMPLETED');
  });

  it('đơn confirmed vẫn chưa đánh giá được', async () => {
    const orderId = await placeOrder(tokens.seller);
    await request(server())
      .patch(`/v1/orders/${orderId}/confirm`)
      .set(auth(tokens.seller))
      .expect(200);

    const res = await review(tokens.buyer, { orderId, stars: 5 }).expect(409);

    expect(res.body.code).toBe('QT6_ORDER_NOT_COMPLETED');
  });

  it('người bán gửi đánh giá cho đơn đã hoàn tất trả 403 NOT_ORDER_BUYER', async () => {
    const orderId = await completeOrder(tokens.seller);

    const res = await review(tokens.seller, { orderId, stars: 5 }).expect(403);

    expect(res.body.code).toBe('NOT_ORDER_BUYER');
  });

  it('tài khoản ngoài cuộc gửi đánh giá trả 403 NOT_ORDER_BUYER', async () => {
    const orderId = await completeOrder(tokens.seller);

    const res = await review(tokens.other, { orderId, stars: 5 }).expect(403);

    expect(res.body.code).toBe('NOT_ORDER_BUYER');
  });

  it('stars bằng 6 trả 400 stars must not be greater than 5', async () => {
    const orderId = await completeOrder(tokens.seller);

    const res = await review(tokens.buyer, { orderId, stars: 6 }).expect(400);

    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(res.body.message).toContain('stars must not be greater than 5');
  });

  it('stars bằng 0 và comment quá dài đều trả 400', async () => {
    const orderId = await completeOrder(tokens.seller);

    await review(tokens.buyer, { orderId, stars: 0 }).expect(400);
    await review(tokens.buyer, {
      orderId,
      stars: 4,
      comment: 'a'.repeat(501),
    }).expect(400);
  });

  it('gửi revieweeId trong body bị từ chối', async () => {
    const orderId = await completeOrder(tokens.seller);

    const res = await review(tokens.buyer, {
      orderId,
      stars: 5,
      revieweeId: ids.other,
    }).expect(400);

    expect(res.body.message).toContain('revieweeId should not exist');
  });

  it('đánh giá hợp lệ trả 201, revieweeId là người bán của tin, lần hai trả 409 QT6_ALREADY_REVIEWED', async () => {
    const orderId = await completeOrder(tokens.seller);

    const first = await review(tokens.buyer, {
      orderId,
      stars: 4,
      comment: 'Đóng gói kỹ, đúng mô tả',
    }).expect(201);
    expect(first.body.data).toMatchObject({
      orderId,
      reviewerId: ids.buyer,
      revieweeId: ids.seller,
      stars: 4,
      comment: 'Đóng gói kỹ, đúng mô tả',
    });

    const second = await review(tokens.buyer, { orderId, stars: 5 }).expect(
      409,
    );
    expect(second.body.code).toBe('QT6_ALREADY_REVIEWED');
  });

  it('hai request đánh giá đồng thời cùng một đơn chỉ tạo một đánh giá', async () => {
    const orderId = await completeOrder(tokens.seller);

    const results = await Promise.all([
      review(tokens.buyer, { orderId, stars: 5 }),
      review(tokens.buyer, { orderId, stars: 5 }),
    ]);

    expect(results.map((r) => r.status).sort((a, b) => a - b)).toEqual([
      201, 409,
    ]);
    const rows: { n: number }[] = await dataSource.query(
      'SELECT count(*)::int AS n FROM reviews WHERE order_id = $1',
      [orderId],
    );
    expect(rows[0].n).toBe(1);
  });

  it('hai người mua đánh giá cùng lúc hai đơn của một người bán thì rating và review_count đủ cả hai', async () => {
    const first = await completeOrder(tokens.raceSeller, tokens.buyer);
    const second = await completeOrder(tokens.raceSeller, tokens.other);

    const results = await Promise.all([
      review(tokens.buyer, { orderId: first, stars: 5 }),
      review(tokens.other, { orderId: second, stars: 3 }),
    ]);

    expect(results.map((r) => r.status).sort((a, b) => a - b)).toEqual([
      201, 201,
    ]);
    expect(await ratingOf(ids.raceSeller)).toEqual({ rating: 4, count: 2 });
  });

  describe('điểm uy tín', () => {
    it('đánh giá 5 sao ra 5, thêm 3 sao thành 4', async () => {
      const first = await completeOrder(tokens.ratedSeller);
      await review(tokens.buyer, { orderId: first, stars: 5 }).expect(201);
      expect(await ratingOf(ids.ratedSeller)).toEqual({ rating: 5, count: 1 });

      const second = await completeOrder(tokens.ratedSeller);
      await review(tokens.buyer, { orderId: second, stars: 3 }).expect(201);
      expect(await ratingOf(ids.ratedSeller)).toEqual({ rating: 4, count: 2 });
    });

    it('xóa một đánh giá rồi đánh giá mới thì điểm tính lại từ nguồn', async () => {
      const [{ n }]: { n: number }[] = await dataSource.query(
        'SELECT count(*)::int AS n FROM reviews WHERE reviewee_id = $1',
        [ids.ratedSeller],
      );
      await dataSource.query(
        `DELETE FROM reviews WHERE id = (
           SELECT id FROM reviews WHERE reviewee_id = $1 AND stars = 3 LIMIT 1
         )`,
        [ids.ratedSeller],
      );
      const orderId = await completeOrder(tokens.ratedSeller);

      await review(tokens.buyer, { orderId, stars: 5 }).expect(201);

      const rows: { avg: string; total: number }[] = await dataSource.query(
        'SELECT AVG(stars)::numeric(2,1) AS avg, count(*)::int AS total FROM reviews WHERE reviewee_id = $1',
        [ids.ratedSeller],
      );
      const stored = await ratingOf(ids.ratedSeller);
      expect(stored.rating).toBe(Number(rows[0].avg));
      expect(stored.count).toBe(rows[0].total);
      expect(stored.count).toBeLessThanOrEqual(n + 1);
    });
  });

  describe('GET /v1/reviews/user/:id', () => {
    it('công khai, mới nhất trước và có meta phân trang', async () => {
      const older = await completeOrder(tokens.seller);
      await review(tokens.buyer, {
        orderId: older,
        stars: 2,
        comment: 'đánh giá cũ',
      }).expect(201);
      const newer = await completeOrder(tokens.seller);
      await review(tokens.buyer, {
        orderId: newer,
        stars: 5,
        comment: 'đánh giá mới',
      }).expect(201);

      const res = await request(server())
        .get(`/v1/reviews/user/${ids.seller}`)
        .query({ page: 1, limit: 2 })
        .expect(200);

      expect(res.body.items).toHaveLength(2);
      expect(res.body.items[0].comment).toBe('đánh giá mới');
      expect(res.body.items[1].comment).toBe('đánh giá cũ');
      expect(res.body.meta).toMatchObject({ page: 1, limit: 2 });
      expect(res.body.meta.total).toBeGreaterThanOrEqual(2);
    });

    it('người dùng không có thật trả 404 USER_NOT_FOUND', async () => {
      const res = await request(server())
        .get('/v1/reviews/user/0b6f2c1e-8d3a-4c57-9a41-5e7d2f9a6b10')
        .expect(404);

      expect(res.body.code).toBe('USER_NOT_FOUND');
    });

    it('id không phải UUID trả 400', async () => {
      await request(server())
        .get('/v1/reviews/user/khong-phai-uuid')
        .expect(400);
    });

    it('limit vượt tối đa trả 400', async () => {
      await request(server())
        .get(`/v1/reviews/user/${ids.seller}`)
        .query({ limit: 99 })
        .expect(400);
    });
  });
});
