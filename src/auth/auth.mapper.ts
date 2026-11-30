import { User } from '../entities/user.entity';
import type { PublicUser } from './auth.types';

export function toPublicUser(user: User): PublicUser {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}
