import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddVideosTable1771500000000 implements MigrationInterface {
  name = 'AddVideosTable1771500000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "videos" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "key" character varying NOT NULL,
        "filename" character varying NOT NULL,
        "contentType" character varying NOT NULL,
        "size" bigint,
        "uploaderId" uuid NOT NULL,
        "status" character varying NOT NULL DEFAULT 'PENDING',
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_videos" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_videos_key" UNIQUE ("key"),
        CONSTRAINT "FK_videos_uploader" FOREIGN KEY ("uploaderId") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`CREATE INDEX "IDX_videos_uploaderId" ON "videos" ("uploaderId")`);
    await queryRunner.query(`CREATE INDEX "IDX_videos_status" ON "videos" ("status")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."IDX_videos_status"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_videos_uploaderId"`);
    await queryRunner.query(`DROP TABLE "videos"`);
  }
}
