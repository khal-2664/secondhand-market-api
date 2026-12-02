import { applyDecorators, SetMetadata, UseGuards } from '@nestjs/common';
import type { PostPolicy } from '../../enums/post-policy.enum';
import { PostPolicyGuard } from '../guards/post-policy.guard';
import { POST_POLICY } from '../posts.constants';

export const CheckPostPolicy = (policy: PostPolicy) =>
  applyDecorators(SetMetadata(POST_POLICY, policy), UseGuards(PostPolicyGuard));
