import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddRefreshTokenUserIdIndex1796020000003 implements MigrationInterface {
  name = 'AddRefreshTokenUserIdIndex1796020000003';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE INDEX "IDX_3ddc983c5f7bcf132fd8732c3f" ON "refresh_tokens"  ("user_id") `,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "public"."IDX_3ddc983c5f7bcf132fd8732c3f"`,
    );
  }
}