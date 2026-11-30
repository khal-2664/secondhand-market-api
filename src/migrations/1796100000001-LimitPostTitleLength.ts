import { MigrationInterface, QueryRunner } from 'typeorm';

export class LimitPostTitleLength1796100000001 implements MigrationInterface {
  name = 'LimitPostTitleLength1796100000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "posts" ALTER COLUMN "title" TYPE character varying(200)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "posts" ALTER COLUMN "title" TYPE character varying(255)`,
    );
  }
}
