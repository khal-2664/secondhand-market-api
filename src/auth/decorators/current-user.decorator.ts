import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { AuthRequest, JwtPayload } from '../auth.types';

export const CurrentUser = createParamDecorator(
  (key: keyof JwtPayload | undefined, ctx: ExecutionContext) => {
    const user = ctx.switchToHttp().getRequest<AuthRequest>().user;
    return key ? user?.[key] : user;
  },
);
