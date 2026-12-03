import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddReviewsAndAdminColumns1796500000001 implements MigrationInterface {
  name = 'AddReviewsAndAdminColumns1796500000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "users" ADD "review_count" integer NOT NULL DEFAULT '0'`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ADD "locked_at" TIMESTAMP WITH TIME ZONE`,
    );
    await queryRunner.query(
      `ALTER TABLE "posts" ADD "deleted_at" TIMESTAMP WITH TIME ZONE`,
    );
    await queryRunner.query(`
      UPDATE users
      SET review_count = received.total
      FROM (
        SELECT reviewee_id, COUNT(*)::int AS total
        FROM reviews
        GROUP BY reviewee_id
      ) AS received
      WHERE users.id = received.reviewee_id
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "posts" DROP COLUMN "deleted_at"`);
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "locked_at"`);
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "review_count"`);
  }
}
