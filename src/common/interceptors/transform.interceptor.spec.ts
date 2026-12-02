import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { lastValueFrom, of } from 'rxjs';
import { TransformInterceptor } from './transform.interceptor';

describe('TransformInterceptor', () => {
  it('bọc kết quả thành data và meta.requestedAt', async () => {
    const next: CallHandler<number[]> = { handle: () => of([1, 2]) };

    const result = await lastValueFrom(
      new TransformInterceptor<number[]>().intercept(
        {} as ExecutionContext,
        next,
      ),
    );

    expect(Object.keys(result)).toEqual(['data', 'meta']);
    expect(result.data).toEqual([1, 2]);
    expect(new Date(result.meta.requestedAt).toISOString()).toBe(
      result.meta.requestedAt,
    );
  });

  it('giữ nguyên kết quả đã có items và meta phân trang', async () => {
    const payload = {
      items: [{ id: 'p1' }],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
    };
    const next: CallHandler<typeof payload> = { handle: () => of(payload) };

    const result = await lastValueFrom(
      new TransformInterceptor<typeof payload>().intercept(
        {} as ExecutionContext,
        next,
      ),
    );

    expect(result).toEqual(payload);
  });
});
