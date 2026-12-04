import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from './../src/app.module';
import { setupApp } from './../src/app.setup';

describe('Posts và Categories (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  const stamp = Date.now();
  const password = 'Wd7$kPz3Lq!e';
  const emails = {
    owner: `e2e.owner.${stamp}@example.com`,
    other: `e2e.other.${stamp}@example.com`,
    admin: `e2e.admin.${stamp}@example.com`,
  };
  const tokens: Record<keyof typeof emails, string> = {
    owner: '',
    other: '',
    admin: '',
  };
  let ownerId = '';
  let categoryId = '';

  const server = () => app.getHttpServer();
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
  const createPost = (token: string, body: object) =>
    request(server()).post('/v1/posts').set(auth(token)).send(body);
  const validPost = () => ({
    title: 'Xe đạp Asama còn mới',
    description: 'Xe đi được 1 năm',
    price: 1_500_000,
    categoryId,
  });

  const loginAs = async (who: keyof typeof emails) => {
    const res = await request(server())
      .post('/v1/auth/login')
      .send({ email: emails[who], password })
      .expect(200);
    tokens[who] = res.body.accessToken;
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
      const res = await request(server())
        .post('/v1/auth/register')
        .send({ name: `E2E ${who}`, email: emails[who], password })
        .expect(201);
      if (who === 'owner') ownerId = res.body.id;
    }
    await dataSource.query(`UPDATE users SET role = 'admin' WHERE email = $1`, [
      emails.admin,
    ]);
    for (const who of Object.keys(emails) as (keyof typeof emails)[]) {
      await loginAs(who);
    }

    const [category]: { id: string }[] = await dataSource.query(
      'SELECT id FROM categories ORDER BY name ASC LIMIT 1',
    );
    categoryId = category.id;

    await dataSource.query(
      `INSERT INTO posts (id, title, description, price, status, seller_id, category_id)
       SELECT gen_random_uuid(), 'E2E list ' || g, 'Dữ liệu phân trang', 2000 + g, 'available', $1, $2
       FROM generate_series(1, 25) AS g`,
      [ownerId, categoryId],
    );
    await dataSource.query(
      `INSERT INTO posts (id, title, description, price, status, seller_id, category_id)
       VALUES
         (gen_random_uuid(), 'E2E Wave Alpha', 'Từ khóa', 1050000, 'available', $1, $2),
         (gen_random_uuid(), 'E2E Wave Beta', 'Từ khóa', 1090000, 'available', $1, $2),
         (gen_random_uuid(), 'E2E Wave Gamma', 'Từ khóa', 1500000, 'available', $1, $2),
         (gen_random_uuid(), 'E2E Khac biet', 'Không khớp', 2000000, 'available', $1, $2)`,
      [ownerId, categoryId],
    );
  });

  afterAll(async () => {
    const list = Object.values(emails);
    await dataSource.query(
      'DELETE FROM posts WHERE seller_id IN (SELECT id FROM users WHERE email = ANY($1))',
      [list],
    );
    await dataSource.query('DELETE FROM users WHERE email = ANY($1)', [list]);
    await app.close();
  });

  it('GET /v1/categories không token trả 200, bọc data và meta, sắp xếp theo tên', async () => {
    const res = await request(server()).get('/v1/categories').expect(200);

    expect(Object.keys(res.body).sort()).toEqual(['data', 'meta']);
    expect(res.body.meta.requestedAt).toEqual(expect.any(String));
    const names = (res.body.data as { name: string }[]).map((c) => c.name);
    const sorted: { name: string }[] = await dataSource.query(
      'SELECT name FROM categories ORDER BY name ASC',
    );
    expect(names.length).toBeGreaterThan(0);
    expect(names).toEqual(sorted.map((c) => c.name));
  });

  it('price -5 trả 400, details.message là mảng; trường lạ status bị từ chối', async () => {
    const negative = await createPost(tokens.owner, {
      ...validPost(),
      price: -5,
    }).expect(400);
    expect(negative.body.message).toContain('price must not be less than 1');
    expect(Array.isArray(negative.body.details.message)).toBe(true);

    const extra = await createPost(tokens.owner, {
      ...validPost(),
      status: 'sold',
    }).expect(400);
    expect(extra.body.message).toContain('property status should not exist');
  });

  it('tạo tin không token 401, có token 201 với status available và sellerId theo token', async () => {
    await request(server()).post('/v1/posts').send(validPost()).expect(401);

    const res = await createPost(tokens.owner, validPost()).expect(201);
    expect(res.body.data).toMatchObject({
      status: 'available',
      sellerId: ownerId,
      price: 1_500_000,
    });
  });

  it('categoryId không có thật trả 400 CATEGORY_NOT_FOUND', async () => {
    const res = await createPost(tokens.owner, {
      ...validPost(),
      categoryId: randomUUID(),
    }).expect(400);
    expect(res.body.code).toBe('CATEGORY_NOT_FOUND');
  });

  it('GET /v1/posts mặc định trả 20 phần tử, meta.total bằng số bản ghi thật', async () => {
    const [{ total }]: { total: number }[] = await dataSource.query(
      'SELECT COUNT(*)::int AS total FROM posts WHERE deleted_at IS NULL',
    );
    const res = await request(server()).get('/v1/posts').expect(200);

    expect(Object.keys(res.body).sort()).toEqual(['items', 'meta']);
    expect(res.body.items).toHaveLength(20);
    expect(res.body.meta).toEqual({
      page: 1,
      limit: 20,
      total,
      totalPages: Math.ceil(total / 20),
    });
  });

  it('GET /v1/posts không token 200; id sai dạng 400 Validation failed (uuid is expected)', async () => {
    const list = await request(server()).get('/v1/posts').expect(200);
    expect(Object.keys(list.body).sort()).toEqual(['items', 'meta']);

    const bad = await request(server())
      .get('/v1/posts/khong-phai-uuid')
      .expect(400);
    expect(bad.body.message).toBe('Validation failed (uuid is expected)');

    const patchBad = await request(server())
      .patch('/v1/posts/khong-phai-uuid')
      .set(auth(tokens.owner))
      .send({ price: 1 })
      .expect(400);
    expect(patchBad.body.message).toBe('Validation failed (uuid is expected)');
  });

  it('QT7: người khác PATCH 403 NOT_POST_OWNER, admin PATCH vẫn 403, chủ tin PATCH 200', async () => {
    const created = await createPost(tokens.owner, validPost()).expect(201);
    const id = created.body.data.id;

    for (const token of [tokens.other, tokens.admin]) {
      const res = await request(server())
        .patch(`/v1/posts/${id}`)
        .set(auth(token))
        .send({ price: 1_000 })
        .expect(403);
      expect(res.body.code).toBe('NOT_POST_OWNER');
    }

    const ok = await request(server())
      .patch(`/v1/posts/${id}`)
      .set(auth(tokens.owner))
      .send({ price: 2_000_000 })
      .expect(200);
    expect(ok.body.data.price).toBe(2_000_000);
  });

  it.each(['title', 'description', 'price', 'categoryId'])(
    'PATCH với %s là null trả 400, tin không bị đổi',
    async (field) => {
      const created = await createPost(tokens.owner, validPost()).expect(201);
      const id = created.body.data.id;

      const res = await request(server())
        .patch(`/v1/posts/${id}`)
        .set(auth(tokens.owner))
        .send({ [field]: null })
        .expect(400);
      expect(res.body.message).toContain(field);

      const after = await request(server()).get(`/v1/posts/${id}`).expect(200);
      expect(after.body.data[field]).toEqual(created.body.data[field]);
    },
  );

  it('tin sold thì chủ tin PATCH cũng trả 403 POST_SOLD', async () => {
    const created = await createPost(tokens.owner, validPost()).expect(201);
    const id = created.body.data.id;
    await dataSource.query(`UPDATE posts SET status = 'sold' WHERE id = $1`, [
      id,
    ]);

    const res = await request(server())
      .patch(`/v1/posts/${id}`)
      .set(auth(tokens.owner))
      .send({ price: 1_000 })
      .expect(403);
    expect(res.body.code).toBe('POST_SOLD');
  });

  it('DELETE: member khác 403, admin xóa tin người khác 204, chủ tin xóa 204 rồi GET 404', async () => {
    const first = await createPost(tokens.owner, validPost()).expect(201);
    const second = await createPost(tokens.owner, validPost()).expect(201);

    const denied = await request(server())
      .delete(`/v1/posts/${first.body.data.id}`)
      .set(auth(tokens.other))
      .expect(403);
    expect(denied.body.code).toBe('NOT_POST_OWNER');

    await request(server())
      .delete(`/v1/posts/${first.body.data.id}`)
      .set(auth(tokens.admin))
      .expect(204);

    const removed = await request(server())
      .delete(`/v1/posts/${second.body.data.id}`)
      .set(auth(tokens.owner))
      .expect(204);
    expect(removed.text).toBe('');

    const missing = await request(server())
      .get(`/v1/posts/${second.body.data.id}`)
      .expect(404);
    expect(missing.body.code).toBe('POST_NOT_FOUND');
  });

  it('interceptor chỉ áp cho posts và categories: login và health giữ hình dạng cũ', async () => {
    const health = await request(server()).get('/v1/health').expect(200);
    expect(health.body.status).toBe('ok');
    expect(health.body.data).toBeUndefined();

    const me = await request(server())
      .get('/v1/auth/me')
      .set(auth(tokens.owner))
      .expect(200);
    expect(me.body.email).toBe(emails.owner);
  });

  it('GET /v1/users/:id cho admin không có passwordHash, member bị 403', async () => {
    const res = await request(server())
      .get(`/v1/users/${ownerId}`)
      .set(auth(tokens.admin))
      .expect(200);
    expect(res.body).toMatchObject({ id: ownerId, email: emails.owner });
    expect(res.body.passwordHash).toBeUndefined();

    await request(server())
      .get(`/v1/users/${ownerId}`)
      .set(auth(tokens.owner))
      .expect(403);
  });

  it('?page=3&limit=5 trả 5 phần tử với meta.page là 3', async () => {
    const res = await request(server())
      .get('/v1/posts')
      .query({ page: 3, limit: 5 })
      .expect(200);

    expect(res.body.items).toHaveLength(5);
    expect(res.body.meta.page).toBe(3);
    expect(res.body.meta.limit).toBe(5);
  });

  it('?limit=51 trả 400; ?page=abc nhắc page phải là số nguyên', async () => {
    const limit = await request(server())
      .get('/v1/posts')
      .query({ limit: 51 })
      .expect(400);
    expect(limit.body.message).toContain('limit must not be greater than 50');

    const page = await request(server())
      .get('/v1/posts')
      .query({ page: 'abc' })
      .expect(400);
    expect(page.body.message).toContain('page must be an integer number');
  });

  it('?q=Wave&limit=3 chỉ trả tin có Wave và meta.total nhỏ hơn tổng số tin', async () => {
    const [{ total }]: { total: number }[] = await dataSource.query(
      'SELECT COUNT(*)::int AS total FROM posts WHERE deleted_at IS NULL',
    );
    const res = await request(server())
      .get('/v1/posts')
      .query({ q: 'Wave', limit: 3 })
      .expect(200);

    expect(res.body.items).toHaveLength(3);
    expect(
      (res.body.items as { title: string }[]).every((item) =>
        item.title.toLowerCase().includes('wave'),
      ),
    ).toBe(true);
    expect(res.body.meta.total).toBeGreaterThan(0);
    expect(res.body.meta.total).toBeLessThan(total);
  });

  it('lọc khoảng giá trả các tin nằm trong minPrice và maxPrice', async () => {
    const res = await request(server())
      .get('/v1/posts')
      .query({ minPrice: 1_000_000, maxPrice: 1_100_000, limit: 50 })
      .expect(200);

    expect(res.body.items.length).toBeGreaterThan(0);
    for (const item of res.body.items as { price: number }[]) {
      expect(item.price).toBeGreaterThanOrEqual(1_000_000);
      expect(item.price).toBeLessThanOrEqual(1_100_000);
    }
  });

  it('?sortBy=price&order=ASC trả giá tăng dần; ?sortBy=sellerId trả 400', async () => {
    const res = await request(server())
      .get('/v1/posts')
      .query({ sortBy: 'price', order: 'ASC', limit: 20 })
      .expect(200);
    const prices = (res.body.items as { price: number }[]).map((item) => item.price);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));

    const bad = await request(server())
      .get('/v1/posts')
      .query({ sortBy: 'sellerId' })
      .expect(400);
    expect(bad.body.message).toContain(
      'sortBy must be one of the following values: createdAt, price',
    );
  });

  it('trang 1 và trang 2 với cùng tham số không trùng tin nào', async () => {
    const query = { sortBy: 'price', order: 'ASC', limit: 5 };
    const first = await request(server()).get('/v1/posts').query({ ...query, page: 1 }).expect(200);
    const second = await request(server()).get('/v1/posts').query({ ...query, page: 2 }).expect(200);
    const firstIds = new Set((first.body.items as { id: string }[]).map((item) => item.id));
    const overlap = (second.body.items as { id: string }[]).filter((item) =>
      firstIds.has(item.id),
    );
    expect(first.body.items).toHaveLength(5);
    expect(second.body.items).toHaveLength(5);
    expect(overlap).toEqual([]);
  });
});
