import { MigrationInterface, QueryRunner } from "typeorm";

export class AddActiveToken1771433292376 implements MigrationInterface {
    name = 'AddActiveToken1771433292376'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "users" ADD "activeToken" text`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "activeToken"`);
    }

}
