import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPostsPriceIndex1796200000001 implements MigrationInterface {
  name = 'AddPostsPriceIndex1796200000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE INDEX "IDX_posts_price" ON "posts" ("price")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."IDX_posts_price"`);
  }
}
