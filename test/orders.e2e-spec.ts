import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from './../src/app.module';
import { setupApp } from './../src/app.setup';

describe('Orders (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  const stamp = Date.now();
  const password = 'R8n#vTq2Wm!x';
  const emails = {
    seller: `e2e.seller.${stamp}@example.com`,
    buyer: `e2e.buyer.${stamp}@example.com`,
    other: `e2e.other.${stamp}@example.com`,
  };
  const tokens: Record<keyof typeof emails, string> = {
    seller: '',
    buyer: '',
    other: '',
  };
  let buyerId = '';
  let categoryId = '';

  const server = () => app.getHttpServer();
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
  const createPost = async (title = 'Đèn bàn cũ còn sáng tốt') => {
    const res = await request(server())
      .post('/v1/posts')
      .set(auth(tokens.seller))
      .send({
        title,
        description: 'Dùng được, có chụp kèm bóng',
        price: 1_250_000,
        categoryId,
      })
      .expect(201);
    return res.body.data as { id: string; price: number; status: string };
  };
  const createOrder = (
    token: string,
    postId: string,
    headers: Record<string, string> = {},
  ) =>
    request(server())
      .post('/v1/orders')
      .set(auth(token))
      .set(headers)
      .send({ postId });

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    setupApp(app);
    await app.init();
    dataSource = app.get(DataSource);

    for (const who of Object.keys(emails) as (keyof typeof emails)[]) {
      const res = await request(server())
        .post('/v1/auth/register')
        .send({ name: `E2E ${who}`, email: emails[who], password })
        .expect(201);
      if (who === 'buyer') buyerId = res.body.id;
    }
    for (const who of Object.keys(emails) as (keyof typeof emails)[]) {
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
    await dataSource.query(
      `DELETE FROM orders
       WHERE buyer_id IN (SELECT id FROM users WHERE email = ANY($1))
          OR post_id IN (SELECT id FROM posts WHERE seller_id IN (SELECT id FROM users WHERE email = ANY($1)))`,
      [list],
    );
    await dataSource.query(
      'DELETE FROM posts WHERE seller_id IN (SELECT id FROM users WHERE email = ANY($1))',
      [list],
    );
    await dataSource.query('DELETE FROM users WHERE email = ANY($1)', [list]);
    await app.close();
  });

  it('đặt mua không token trả 401', async () => {
    const post = await createPost();
    await request(server()).post('/v1/orders').send({ postId: post.id }).expect(401);
  });

  it('đặt mua hợp lệ trả 201 pending, amount đúng giá tin, tin chuyển reserved', async () => {
    const post = await createPost();
    const res = await createOrder(tokens.buyer, post.id).expect(201);

    expect(res.body.data).toMatchObject({
      postId: post.id,
      buyerId,
      amount: post.price,
      status: 'pending',
    });

    const after = await request(server()).get(`/v1/posts/${post.id}`).expect(200);
    expect(after.body.data.status).toBe('reserved');
  });

  it('người bán tự mua trả 400 QT1_SELF_PURCHASE', async () => {
    const post = await createPost();
    const res = await createOrder(tokens.seller, post.id).expect(400);
    expect(res.body.code).toBe('QT1_SELF_PURCHASE');
  });

  it('người thứ hai mua tin đã reserved trả 409 QT2_NOT_AVAILABLE', async () => {
    const post = await createPost();
    await createOrder(tokens.buyer, post.id).expect(201);

    const res = await createOrder(tokens.other, post.id).expect(409);
    expect(res.body.code).toBe('QT2_NOT_AVAILABLE');
  });

  it('tin available còn đơn pending trả 409 QT3_ORDER_EXISTS; đơn cancelled thì mua lại được', async () => {
    const post = await createPost();
    const created = await createOrder(tokens.buyer, post.id).expect(201);

    await dataSource.query(
      `UPDATE posts SET status = 'available' WHERE id = $1`,
      [post.id],
    );
    const blocked = await createOrder(tokens.other, post.id).expect(409);
    expect(blocked.body.code).toBe('QT3_ORDER_EXISTS');

    await dataSource.query(
      `UPDATE orders SET status = 'cancelled' WHERE id = $1`,
      [created.body.data.id],
    );
    const again = await createOrder(tokens.other, post.id).expect(201);
    expect(again.body.data).toMatchObject({
      postId: post.id,
      status: 'pending',
      amount: post.price,
    });
    expect(again.body.data.buyerId).not.toBe(buyerId);
  });

  it('postId không có thật trả 400 POST_NOT_FOUND', async () => {
    const res = await createOrder(tokens.buyer, randomUUID()).expect(400);
    expect(res.body.code).toBe('POST_NOT_FOUND');
  });

  it('GET /v1/orders chỉ trả đơn của tài khoản đang gọi, có phân trang', async () => {
    const first = await createPost('Ghế gỗ tựa lưng');
    const second = await createPost('Bàn học gỗ thông');
    await createOrder(tokens.buyer, first.id).expect(201);
    await createOrder(tokens.other, second.id).expect(201);

    const mine = await request(server())
      .get('/v1/orders')
      .set(auth(tokens.buyer))
      .expect(200);
    expect(Object.keys(mine.body).sort()).toEqual(['items', 'meta']);
    expect(
      (mine.body.items as { buyerId: string; postId: string }[]).every(
        (item) => item.buyerId === buyerId,
      ),
    ).toBe(true);
    expect(
      (mine.body.items as { postId: string }[]).map((item) => item.postId),
    ).toContain(first.id);
    expect(
      (mine.body.items as { postId: string }[]).map((item) => item.postId),
    ).not.toContain(second.id);
    expect(mine.body.meta).toMatchObject({
      page: 1,
      limit: 20,
      total: expect.any(Number),
    });

    const paged = await request(server())
      .get('/v1/orders')
      .query({ page: 1, limit: 1 })
      .set(auth(tokens.buyer))
      .expect(200);
    expect(paged.body.items).toHaveLength(1);
    expect(paged.body.meta.limit).toBe(1);
  });

  it('hai lần POST cùng Idempotency-Key trả cùng một đơn, bảng chỉ thêm một dòng', async () => {
    const post = await createPost('Kệ sách ba tầng');
    const key = `order-key-${stamp}-${post.id}`;
    const first = await createOrder(tokens.buyer, post.id, {
      'Idempotency-Key': key,
    }).expect(201);
    const second = await createOrder(tokens.buyer, post.id, {
      'Idempotency-Key': key,
    }).expect(201);

    expect(second.body.data.id).toBe(first.body.data.id);
    const [{ count }]: { count: number }[] = await dataSource.query(
      'SELECT COUNT(*)::int AS count FROM orders WHERE post_id = $1',
      [post.id],
    );
    expect(count).toBe(1);
  });

  it('hai request đồng thời tới cùng một tin: một 201 và một 409', async () => {
    const post = await createPost('Quạt trần còn bảo hành');
    const [first, second] = await Promise.all([
      createOrder(tokens.buyer, post.id),
      createOrder(tokens.other, post.id),
    ]);
    const statuses = [first.status, second.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);
    const conflict = first.status === 409 ? first : second;
    expect(conflict.body.code).toBe('QT2_NOT_AVAILABLE');
    const [{ count }]: { count: number }[] = await dataSource.query(
      `SELECT COUNT(*)::int AS count FROM orders
       WHERE post_id = $1 AND status IN ('pending', 'confirmed')`,
      [post.id],
    );
    expect(count).toBe(1);
  });
});
