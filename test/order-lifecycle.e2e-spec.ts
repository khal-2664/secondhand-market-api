import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from './../src/app.module';
import { setupApp } from './../src/app.setup';

describe('Order lifecycle (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  const stamp = Date.now();
  const password = 'Pk4%rGv9Tn#c';
  const emails = {
    seller: `e2e.life.seller.${stamp}@example.com`,
    buyer: `e2e.life.buyer.${stamp}@example.com`,
    other: `e2e.life.other.${stamp}@example.com`,
  };
  const tokens: Record<keyof typeof emails, string> = {
    seller: '',
    buyer: '',
    other: '',
  };
  let categoryId = '';

  const server = () => app.getHttpServer();
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
  const createPost = async () => {
    const res = await request(server())
      .post('/v1/posts')
      .set(auth(tokens.seller))
      .send({
        title: 'Bàn học gỗ sồi còn chắc',
        description: 'Có vài vết xước nhỏ ở mặt bàn',
        price: 2_400_000,
        categoryId,
      })
      .expect(201);
    return res.body.data.id as string;
  };
  const placeOrder = async () => {
    const postId = await createPost();
    const res = await request(server())
      .post('/v1/orders')
      .set(auth(tokens.buyer))
      .send({ postId })
      .expect(201);
    return { postId, orderId: res.body.data.id as string };
  };
  const act = (
    action: 'confirm' | 'complete' | 'cancel',
    orderId: string,
    token: string,
  ) =>
    request(server()).patch(`/v1/orders/${orderId}/${action}`).set(auth(token));
  const postStatus = async (postId: string) => {
    const res = await request(server()).get(`/v1/posts/${postId}`).expect(200);
    return res.body.data.status as string;
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    setupApp(app);
    await app.init();
    dataSource = app.get(DataSource);

    for (const who of Object.keys(emails) as (keyof typeof emails)[]) {
      await request(server())
        .post('/v1/auth/register')
        .send({ name: `E2E ${who}`, email: emails[who], password })
        .expect(201);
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
    const sellerPosts =
      'SELECT id FROM posts WHERE seller_id IN (SELECT id FROM users WHERE email = ANY($1))';
    await dataSource.query(
      `DELETE FROM order_status_history WHERE order_id IN (SELECT id FROM orders WHERE post_id IN (${sellerPosts}))`,
      [list],
    );
    await dataSource.query(
      `DELETE FROM orders WHERE post_id IN (${sellerPosts})`,
      [list],
    );
    await dataSource.query(
      'DELETE FROM posts WHERE seller_id IN (SELECT id FROM users WHERE email = ANY($1))',
      [list],
    );
    await dataSource.query(
      'DELETE FROM refresh_tokens WHERE user_id IN (SELECT id FROM users WHERE email = ANY($1))',
      [list],
    );
    await dataSource.query('DELETE FROM users WHERE email = ANY($1)', [list]);
    await app.close();
  });

  it('complete trên đơn pending trả 409 QT4_INVALID_TRANSITION, thông điệp có cả complete lẫn pending', async () => {
    const { orderId } = await placeOrder();

    const res = await act('complete', orderId, tokens.buyer).expect(409);

    expect(res.body.code).toBe('QT4_INVALID_TRANSITION');
    expect(res.body.message).toContain('complete');
    expect(res.body.message).toContain('pending');
  });

  it('người bán confirm rồi người mua complete đều 200, sau đó cancel trả 409', async () => {
    const { orderId } = await placeOrder();

    const confirmed = await act('confirm', orderId, tokens.seller).expect(200);
    expect(confirmed.body.data.status).toBe('confirmed');
    const completed = await act('complete', orderId, tokens.buyer).expect(200);
    expect(completed.body.data.status).toBe('completed');
    const cancelled = await act('cancel', orderId, tokens.buyer).expect(409);
    expect(cancelled.body.code).toBe('QT4_INVALID_TRANSITION');
  });

  it('đơn không có thật trả 404 ORDER_NOT_FOUND', async () => {
    const res = await act(
      'confirm',
      '0b6f2c1e-8d3a-4c57-9a41-5e7d2f9a6b10',
      tokens.seller,
    ).expect(404);

    expect(res.body.code).toBe('ORDER_NOT_FOUND');
  });

  it('id không phải UUID trả 400', async () => {
    await act('confirm', 'khong-phai-uuid', tokens.seller).expect(400);
  });

  it('không token trả 401', async () => {
    const { orderId } = await placeOrder();

    await request(server()).patch(`/v1/orders/${orderId}/confirm`).expect(401);
  });

  it('người mua gọi confirm trả 403 NOT_ORDER_PARTY', async () => {
    const { orderId } = await placeOrder();

    const res = await act('confirm', orderId, tokens.buyer).expect(403);

    expect(res.body.code).toBe('NOT_ORDER_PARTY');
  });

  it('người bán gọi complete trả 403 NOT_ORDER_PARTY', async () => {
    const { orderId } = await placeOrder();
    await act('confirm', orderId, tokens.seller).expect(200);

    const res = await act('complete', orderId, tokens.seller).expect(403);

    expect(res.body.code).toBe('NOT_ORDER_PARTY');
  });

  it('tài khoản ngoài cuộc gọi cancel trả 403', async () => {
    const { orderId } = await placeOrder();

    const res = await act('cancel', orderId, tokens.other).expect(403);

    expect(res.body.code).toBe('NOT_ORDER_PARTY');
  });

  it('confirm không đổi trạng thái tin, tin vẫn reserved', async () => {
    const { postId, orderId } = await placeOrder();

    await act('confirm', orderId, tokens.seller).expect(200);

    expect(await postStatus(postId)).toBe('reserved');
  });

  it('hoàn tất đơn thì tin chuyển sold', async () => {
    const { postId, orderId } = await placeOrder();
    await act('confirm', orderId, tokens.seller).expect(200);

    await act('complete', orderId, tokens.buyer).expect(200);

    expect(await postStatus(postId)).toBe('sold');
  });

  it('người bán hủy đơn thì tin về available và mua lại được', async () => {
    const { postId, orderId } = await placeOrder();

    const res = await act('cancel', orderId, tokens.seller).expect(200);
    expect(res.body.data.status).toBe('cancelled');
    expect(await postStatus(postId)).toBe('available');

    await request(server())
      .post('/v1/orders')
      .set(auth(tokens.buyer))
      .send({ postId })
      .expect(201);
  });

  it('người mua hủy đơn đã confirmed thì tin về available', async () => {
    const { postId, orderId } = await placeOrder();
    await act('confirm', orderId, tokens.seller).expect(200);

    await act('cancel', orderId, tokens.buyer).expect(200);

    expect(await postStatus(postId)).toBe('available');
  });

  it('hai request confirm đồng thời chỉ một request thành công', async () => {
    const { orderId } = await placeOrder();

    const results = await Promise.all([
      act('confirm', orderId, tokens.seller),
      act('confirm', orderId, tokens.seller),
    ]);

    expect(results.map((r) => r.status).sort((a, b) => a - b)).toEqual([
      200, 409,
    ]);
    const rows: { n: string }[] = await dataSource.query(
      'SELECT count(*)::int AS n FROM order_status_history WHERE order_id = $1',
      [orderId],
    );
    expect(Number(rows[0].n)).toBe(1);
  });

  describe('GET /v1/orders/:id', () => {
    it('hai bên của đơn xem được chi tiết', async () => {
      const { orderId } = await placeOrder();

      const asBuyer = await request(server())
        .get(`/v1/orders/${orderId}`)
        .set(auth(tokens.buyer))
        .expect(200);
      const asSeller = await request(server())
        .get(`/v1/orders/${orderId}`)
        .set(auth(tokens.seller))
        .expect(200);

      expect(asBuyer.body.data.id).toBe(orderId);
      expect(asSeller.body.data.id).toBe(orderId);
    });

    it('người ngoài cuộc trả 403 NOT_ORDER_PARTY', async () => {
      const { orderId } = await placeOrder();

      const res = await request(server())
        .get(`/v1/orders/${orderId}`)
        .set(auth(tokens.other))
        .expect(403);

      expect(res.body.code).toBe('NOT_ORDER_PARTY');
    });

    it('đơn không có thật trả 404 ORDER_NOT_FOUND', async () => {
      const res = await request(server())
        .get('/v1/orders/0b6f2c1e-8d3a-4c57-9a41-5e7d2f9a6b10')
        .set(auth(tokens.buyer))
        .expect(404);

      expect(res.body.code).toBe('ORDER_NOT_FOUND');
    });
  });

  describe('GET /v1/orders/:id/history', () => {
    it('một vòng đời đầy đủ ghi đúng hai dòng theo thứ tự', async () => {
      const { orderId } = await placeOrder();
      await act('confirm', orderId, tokens.seller).expect(200);
      await act('complete', orderId, tokens.buyer).expect(200);

      const res = await request(server())
        .get(`/v1/orders/${orderId}/history`)
        .set(auth(tokens.buyer))
        .expect(200);

      expect(
        res.body.data.map(
          (row: { fromStatus: string; toStatus: string }) =>
            `${row.fromStatus}>${row.toStatus}`,
        ),
      ).toEqual(['pending>confirmed', 'confirmed>completed']);
    });

    it('hành động vi phạm QT4 không thêm dòng lịch sử', async () => {
      const { orderId } = await placeOrder();
      await act('complete', orderId, tokens.buyer).expect(409);

      const res = await request(server())
        .get(`/v1/orders/${orderId}/history`)
        .set(auth(tokens.seller))
        .expect(200);

      expect(res.body.data).toHaveLength(0);
    });

    it('lịch sử lưu định danh người thực hiện', async () => {
      const { orderId } = await placeOrder();
      await act('cancel', orderId, tokens.seller).expect(200);

      const rows: { actor_id: string; seller_id: string }[] =
        await dataSource.query(
          `SELECT h.actor_id, p.seller_id
           FROM order_status_history h
           JOIN orders o ON o.id = h.order_id
           JOIN posts p ON p.id = o.post_id
           WHERE h.order_id = $1`,
          [orderId],
        );

      expect(rows).toHaveLength(1);
      expect(rows[0].actor_id).toBe(rows[0].seller_id);
    });

    it('người ngoài cuộc trả 403', async () => {
      const { orderId } = await placeOrder();

      await request(server())
        .get(`/v1/orders/${orderId}/history`)
        .set(auth(tokens.other))
        .expect(403);
    });
  });
});
