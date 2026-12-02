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
});
