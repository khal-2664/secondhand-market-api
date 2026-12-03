import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { OrderStatus } from '../enums/order-status.enum';
import { AbstractEntity } from './abstract.entity';
import { Order } from './order.entity';
import { User } from './user.entity';

@Entity({ name: 'order_status_history' })
export class OrderStatusHistory extends AbstractEntity {
  @Index()
  @Column({ name: 'order_id', type: 'uuid' })
  orderId: string;

  @ManyToOne(() => Order)
  @JoinColumn({ name: 'order_id' })
  order: Order;

  @Column({
    name: 'from_status',
    type: 'enum',
    enum: OrderStatus,
    enumName: 'order_status',
  })
  fromStatus: OrderStatus;

  @Column({
    name: 'to_status',
    type: 'enum',
    enum: OrderStatus,
    enumName: 'order_status',
  })
  toStatus: OrderStatus;

  @Index()
  @Column({ name: 'actor_id', type: 'uuid' })
  actorId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'actor_id' })
  actor: User;
}
