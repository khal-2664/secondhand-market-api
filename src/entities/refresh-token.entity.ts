import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { REFRESH_TOKEN_HASH_LENGTH } from '../common/constants/column-lengths';
import { AbstractEntity } from './abstract.entity';
import { User } from './user.entity';

@Entity({ name: 'refresh_tokens' })
export class RefreshToken extends AbstractEntity {
  @Index()
  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Index({ unique: true })
  @Column({
    name: 'token_hash',
    type: 'varchar',
    length: REFRESH_TOKEN_HASH_LENGTH,
    select: false,
  })
  tokenHash: string;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt: Date;

  @Column({ name: 'revoked_at', type: 'timestamptz', nullable: true })
  revokedAt: Date | null;
}