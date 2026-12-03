import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from './../src/app.module';
import { setupApp } from './../src/app.setup';

describe('Admin (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  const stamp = Date.now();
  const password = 'Jt5!nXb8Qr#m';
  const emails = {
    admin: `e2e.ad.admin.${stamp}@example.com`,
    seller: `e2e.ad.seller.${stamp}@example.com`,
    buyer: `e2e.ad.buyer.${stamp}@example.com`,
    victim: `e2e.ad.victim.${stamp}@example.com`,
  };
  type Who = keyof typeof emails;
  const tokens: Record<'admin' | 'seller' | 'buyer', string> = {
    admin: '',
    seller: '',
    buyer: '',
  };
  const ids = {} as Record<Who, string>;
  let categoryId = '';

  const server = () => app.getHttpServer();
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
  const login = (who: Who) =>
    request(server())
      .post('/v1/auth/login')
      .send({ email: emails[who], password });
  const createPost = async (title = 'Giá sách gỗ bốn tầng') => {
    const res = await request(server())
      .post('/v1/posts')
      .set(auth(tokens.seller))
      .send({
        title,
        description: 'Lắp ráp dễ, còn chắc chắn',
        price: 650_000,
        categoryId,
      })
      .expect(201);
    return res.body.data.id as string;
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
    await dataSource.query(`UPDATE users SET role = 'admin' WHERE id = $1`, [
      ids.admin,
    ]);
    for (const who of ['admin', 'seller', 'buyer'] as const) {
      const res = await login(who).expect(200);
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

  describe('phân quyền nhóm /v1/admin', () => {
    it('không token trả 401', async () => {
      const postId = await createPost();

      await request(server()).delete(`/v1/admin/posts/${postId}`).expect(401);
    });

    it('member gọi bất kỳ endpoint nào cũng trả 403 FORBIDDEN_ROLE', async () => {
      const postId = await createPost();
      const calls = [
        request(server()).get(`/v1/admin/posts/${postId}`),
        request(server()).delete(`/v1/admin/posts/${postId}`),
        request(server()).patch(`/v1/admin/users/${ids.victim}/lock`),
      ];

      for (const call of calls) {
        const res = await call.set(auth(tokens.buyer)).expect(403);
        expect(res.body.code).toBe('FORBIDDEN_ROLE');
      }
    });
  });

  describe('gỡ tin bằng xóa mềm', () => {
    it('admin gỡ tin trả 204, GET /v1/posts/:id trả 404 nhưng dòng vẫn còn với deleted_at', async () => {
      const postId = await createPost();

      await request(server())
        .delete(`/v1/admin/posts/${postId}`)
        .set(auth(tokens.admin))
        .expect(204);

      await request(server()).get(`/v1/posts/${postId}`).expect(404);
      const rows: { deleted_at: Date | null }[] = await dataSource.query(
        'SELECT deleted_at FROM posts WHERE id = $1',
        [postId],
      );
      expect(rows).toHaveLength(1);
      expect(rows[0].deleted_at).not.toBeNull();
    });

    it('GET /v1/admin/posts/:id đọc được tin đã gỡ', async () => {
      const postId = await createPost();
      await request(server())
        .delete(`/v1/admin/posts/${postId}`)
        .set(auth(tokens.admin))
        .expect(204);

      const res = await request(server())
        .get(`/v1/admin/posts/${postId}`)
        .set(auth(tokens.admin))
        .expect(200);

      expect(res.body.data.id).toBe(postId);
      expect(res.body.data.deletedAt).not.toBeNull();
    });

    it('tin đã gỡ không còn trong danh sách và kết quả tìm kiếm', async () => {
      const keyword = `Gỡtin${stamp}`;
      const postId = await createPost(`Bộ ${keyword} cũ`);
      const before = await request(server())
        .get('/v1/posts')
        .query({ q: keyword })
        .expect(200);
      expect(before.body.meta.total).toBe(1);

      await request(server())
        .delete(`/v1/admin/posts/${postId}`)
        .set(auth(tokens.admin))
        .expect(204);

      const after = await request(server())
        .get('/v1/posts')
        .query({ q: keyword })
        .expect(200);
      expect(after.body.meta.total).toBe(0);
      expect(after.body.items).toHaveLength(0);
      const priceFiltered = await request(server())
        .get('/v1/posts')
        .query({ minPrice: 650_000, maxPrice: 650_000, limit: 50 })
        .expect(200);
      expect(
        priceFiltered.body.items.some(
          (item: { id: string }) => item.id === postId,
        ),
      ).toBe(false);
    });

    it('gỡ tin đã gỡ rồi hoặc không có thật trả 404 POST_NOT_FOUND', async () => {
      const postId = await createPost();
      await request(server())
        .delete(`/v1/admin/posts/${postId}`)
        .set(auth(tokens.admin))
        .expect(204);

      const again = await request(server())
        .delete(`/v1/admin/posts/${postId}`)
        .set(auth(tokens.admin))
        .expect(404);
      expect(again.body.code).toBe('POST_NOT_FOUND');

      await request(server())
        .get('/v1/admin/posts/0b6f2c1e-8d3a-4c57-9a41-5e7d2f9a6b10')
        .set(auth(tokens.admin))
        .expect(404);
    });

    it('id không phải UUID trả 400', async () => {
      await request(server())
        .delete('/v1/admin/posts/khong-phai-uuid')
        .set(auth(tokens.admin))
        .expect(400);
    });

    it('đơn của tin đã gỡ vẫn xem và hủy được', async () => {
      const postId = await createPost();
      const order = await request(server())
        .post('/v1/orders')
        .set(auth(tokens.buyer))
        .send({ postId })
        .expect(201);
      const orderId = order.body.data.id as string;
      await request(server())
        .delete(`/v1/admin/posts/${postId}`)
        .set(auth(tokens.admin))
        .expect(204);

      await request(server())
        .get(`/v1/orders/${orderId}`)
        .set(auth(tokens.seller))
        .expect(200);
      await request(server())
        .patch(`/v1/orders/${orderId}/cancel`)
        .set(auth(tokens.buyer))
        .expect(200);
    });
  });

  describe('khóa tài khoản', () => {
    it('đăng nhập sau khi khóa trả 401 ACCOUNT_LOCKED, refresh token bị thu hồi, access token cũ còn dùng được tới khi hết hạn', async () => {
      const victimLogin = await login('victim').expect(200);
      const locked = await request(server())
        .patch(`/v1/admin/users/${ids.victim}/lock`)
        .set(auth(tokens.admin))
        .expect(200);
      expect(locked.body.data.lockedAt).not.toBeNull();
      expect(locked.body.data.passwordHash).toBeUndefined();

      const relogin = await login('victim').expect(401);
      expect(relogin.body.code).toBe('ACCOUNT_LOCKED');

      const refresh = await request(server())
        .post('/v1/auth/refresh')
        .send({ refreshToken: victimLogin.body.refreshToken })
        .expect(401);
      expect(refresh.body.code).toBe('INVALID_REFRESH_TOKEN');

      const me = await request(server())
        .get('/v1/auth/me')
        .set(auth(victimLogin.body.accessToken))
        .expect(200);
      expect(me.body.id).toBe(ids.victim);
    });

    it('khóa tài khoản không có thật trả 404 USER_NOT_FOUND', async () => {
      const res = await request(server())
        .patch('/v1/admin/users/0b6f2c1e-8d3a-4c57-9a41-5e7d2f9a6b10/lock')
        .set(auth(tokens.admin))
        .expect(404);

      expect(res.body.code).toBe('USER_NOT_FOUND');
    });
  });
});
