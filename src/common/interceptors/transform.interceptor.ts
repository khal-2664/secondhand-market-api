import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { map, type Observable } from 'rxjs';

export interface Envelope<T> {
  data: T;
  meta: { requestedAt: string };
}

export interface PaginatedResult<T> {
  items: T[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export function isPaginatedResult(
  value: unknown,
): value is PaginatedResult<unknown> {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  if (!('items' in value) || !('meta' in value)) {
    return false;
  }
  const meta = value.meta;
  return (
    typeof meta === 'object' &&
    meta !== null &&
    'page' in meta &&
    'limit' in meta &&
    'total' in meta &&
    'totalPages' in meta
  );
}

@Injectable()
export class TransformInterceptor<T> implements NestInterceptor<
  T,
  Envelope<T> | PaginatedResult<unknown>
> {
  intercept(
    _ctx: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<Envelope<T> | PaginatedResult<unknown>> {
    const requestedAt = new Date().toISOString();
    return next.handle().pipe(
      map((data) => {
        if (isPaginatedResult(data)) {
          return data;
        }
        return { data, meta: { requestedAt } };
      }),
    );
  }
}
