import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from './../src/app.module';
import { setupApp } from './../src/app.setup';

describe('Luồng xác thực và đặt mua (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  const stamp = Date.now();
  const password = 'Wd7$kPz3Lq!e';
  const emails = {
    seller: `flow.seller.${stamp}@example.com`,
    buyer: `flow.buyer.${stamp}@example.com`,
    newcomerA: `flow.newcomer.a.${stamp}@example.com`,
    newcomerB: `flow.newcomer.b.${stamp}@example.com`,
  };
  const tokens = { seller: '', buyer: '' };
  let categoryId = '';

  const server = () => app.getHttpServer();
  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
  const register = (email: string) =>
    request(server())
      .post('/v1/auth/register')
      .send({ name: 'Flow', email, password });
  const login = (email: string, pass = password) =>
    request(server()).post('/v1/auth/login').send({ email, password: pass });
  const createPost = (token: string, price = 1_250_000) =>
    request(server()).post('/v1/posts').set(auth(token)).send({
      title: 'Bàn học gỗ còn chắc chắn',
      description: 'Dùng được, có vết xước nhẹ ở mép bàn',
      price,
      categoryId,
    });
  const createOrder = (token: string, postId: string) =>
    request(server()).post('/v1/orders').set(auth(token)).send({ postId });

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    setupApp(app);
    await app.init();
    dataSource = app.get(DataSource);

    await register(emails.seller).expect(201);
    await register(emails.buyer).expect(201);
    const sellerLogin = await login(emails.seller).expect(200);
    const buyerLogin = await login(emails.buyer).expect(200);
    tokens.seller = sellerLogin.body.accessToken;
    tokens.buyer = buyerLogin.body.accessToken;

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

  it('đăng ký hai tài khoản mới trả 201 và không có passwordHash', async () => {
    const first = await register(emails.newcomerA).expect(201);
    const second = await register(emails.newcomerB).expect(201);

    expect(first.body).toEqual({
      id: expect.any(String),
      name: 'Flow',
      email: emails.newcomerA,
      role: 'member',
    });
    expect(second.body.email).toBe(emails.newcomerB);
    expect(first.body).not.toHaveProperty('passwordHash');
  });

  it('đăng ký trùng email trả 409 EMAIL_TAKEN', async () => {
    const res = await register(emails.seller).expect(409);

    expect(res.body.code).toBe('EMAIL_TAKEN');
  });

  it('đăng nhập sai mật khẩu trả 401 INVALID_CREDENTIALS', async () => {
    const res = await login(emails.seller, 'Sai-mat-khau-1!').expect(401);

    expect(res.body.code).toBe('INVALID_CREDENTIALS');
  });

  it('đăng nhập đúng trả accessToken gồm ba phần', async () => {
    const res = await login(emails.buyer).expect(200);

    expect(res.body.accessToken.split('.')).toHaveLength(3);
  });

  it('gọi endpoint cần token mà không gửi token trả 401 MISSING_TOKEN', async () => {
    const res = await request(server()).get('/v1/auth/me').expect(401);

    expect(res.body.code).toBe('MISSING_TOKEN');
  });

  it('tạo tin giá âm trả 400 và chi tiết nêu rõ giá', async () => {
    const res = await createPost(tokens.seller, -5).expect(400);

    expect(res.body.message).toContain('price must not be less than 1');
  });

  it('tạo tin hợp lệ trả 201, tin ở available', async () => {
    const res = await createPost(tokens.seller).expect(201);

    expect(res.body.data).toMatchObject({
      status: 'available',
      price: 1_250_000,
    });
  });

  it('người bán tự đặt mua tin của mình trả 400 QT1_SELF_PURCHASE', async () => {
    const post = await createPost(tokens.seller).expect(201);

    const res = await createOrder(tokens.seller, post.body.data.id).expect(400);

    expect(res.body.code).toBe('QT1_SELF_PURCHASE');
  });

  it('người mua đặt mua thành công trả 201 pending và tin chuyển sang reserved', async () => {
    const post = await createPost(tokens.seller).expect(201);

    const res = await createOrder(tokens.buyer, post.body.data.id).expect(201);
    const after = await request(server())
      .get(`/v1/posts/${post.body.data.id}`)
      .expect(200);

    expect(res.body.data).toMatchObject({
      postId: post.body.data.id,
      amount: 1_250_000,
      status: 'pending',
    });
    expect(after.body.data.status).toBe('reserved');
  });

  it('đặt mua lần hai cùng một tin trả 409 QT2_NOT_AVAILABLE', async () => {
    const post = await createPost(tokens.seller).expect(201);
    await createOrder(tokens.buyer, post.body.data.id).expect(201);

    const res = await createOrder(tokens.buyer, post.body.data.id).expect(409);

    expect(res.body.code).toBe('QT2_NOT_AVAILABLE');
  });
});
