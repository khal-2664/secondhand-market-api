import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  UpdateDateColumn,
} from 'typeorm';
import { IDEMPOTENCY_KEY_MAX_LENGTH } from '../common/constants/column-lengths';
import { OrderStatus } from '../enums/order-status.enum';
import {
  UQ_ORDERS_ACTIVE_POST,
  UQ_ORDERS_ACTIVE_POST_WHERE,
} from '../orders/orders.constants';
import { AbstractEntity } from './abstract.entity';
import { Post } from './post.entity';
import { User } from './user.entity';

@Entity({ name: 'orders' })
@Check('CHK_orders_amount_positive', '"amount" > 0')
@Index(UQ_ORDERS_ACTIVE_POST, ['postId'], {
  unique: true,
  where: UQ_ORDERS_ACTIVE_POST_WHERE,
})
export class Order extends AbstractEntity {
  @Index()
  @Column({ name: 'post_id', type: 'uuid' })
  postId: string;

  @ManyToOne(() => Post)
  @JoinColumn({ name: 'post_id' })
  post: Post;

  @Index()
  @Column({ name: 'buyer_id', type: 'uuid' })
  buyerId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'buyer_id' })
  buyer: User;

  @Column({ type: 'integer' })
  amount: number;

  @Column({
    type: 'enum',
    enum: OrderStatus,
    enumName: 'order_status',
    default: OrderStatus.Pending,
  })
  status: OrderStatus;

  @Index('UQ_orders_idempotency_key', { unique: true })
  @Column({
    name: 'idempotency_key',
    type: 'varchar',
    length: IDEMPOTENCY_KEY_MAX_LENGTH,
    nullable: true,
  })
  idempotencyKey?: string | null;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
