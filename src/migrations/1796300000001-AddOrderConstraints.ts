import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddOrderConstraints1796300000001 implements MigrationInterface {
  name = 'AddOrderConstraints1796300000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE orders AS leftover
      SET status = 'cancelled'
      WHERE leftover.status IN ('pending', 'confirmed')
        AND leftover.id NOT IN (
          SELECT kept.id
          FROM (
            SELECT DISTINCT ON (post_id) id
            FROM orders
            WHERE status IN ('pending', 'confirmed')
            ORDER BY post_id, created_at ASC, id ASC
          ) AS kept
        )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_orders_active_post" ON "orders" ("post_id") WHERE status IN ('pending', 'confirmed')`,
    );
    await queryRunner.query(
      `ALTER TABLE "orders" ADD "idempotency_key" character varying(255)`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_orders_idempotency_key" ON "orders" ("idempotency_key")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."UQ_orders_idempotency_key"`);
    await queryRunner.query(
      `ALTER TABLE "orders" DROP COLUMN "idempotency_key"`,
    );
    await queryRunner.query(`DROP INDEX "public"."UQ_orders_active_post"`);
  }
}
