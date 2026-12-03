import { Exclude } from 'class-transformer';
import { Check, Column, Entity } from 'typeorm';
import {
  PASSWORD_HASH_LENGTH,
  USER_EMAIL_MAX_LENGTH,
  USER_NAME_MAX_LENGTH,
  USER_ROLE_MAX_LENGTH,
} from '../common/constants/column-lengths';
import { UserRole } from '../enums/user-role.enum';
import { AbstractEntity } from './abstract.entity';

@Entity({ name: 'users' })
@Check('CHK_users_rating_range', '"rating" >= 0 AND "rating" <= 5')
export class User extends AbstractEntity {
  @Column({ type: 'varchar', length: USER_NAME_MAX_LENGTH })
  name: string;

  @Column({ type: 'varchar', length: USER_EMAIL_MAX_LENGTH, unique: true })
  email: string;

  @Exclude()
  @Column({
    name: 'password_hash',
    type: 'varchar',
    length: PASSWORD_HASH_LENGTH,
    select: false,
  })
  passwordHash: string;

  @Column({
    type: 'numeric',
    precision: 2,
    scale: 1,
    default: 0,
    transformer: {
      to: (value: number) => value,
      from: (value: string) => Number(value),
    },
  })
  rating: number;

  @Column({
    type: 'varchar',
    length: USER_ROLE_MAX_LENGTH,
    default: UserRole.Member,
  })
  role: UserRole;

  @Column({ name: 'review_count', type: 'integer', default: 0 })
  reviewCount: number;

  @Column({ name: 'locked_at', type: 'timestamptz', nullable: true })
  lockedAt: Date | null;
}
