export class AllowGeneratedMediaAssets1797940800000 {
  name = 'AllowGeneratedMediaAssets1797940800000';

  async up(queryRunner) {
    await queryRunner.query(`
      ALTER TABLE media_assets
      DROP CONSTRAINT "CHK_media_assets_origin_type"
    `);

    await queryRunner.query(`
      ALTER TABLE media_assets
      ALTER COLUMN origin_type TYPE varchar(9)
    `);

    await queryRunner.query(`
      ALTER TABLE media_assets
      ADD CONSTRAINT "CHK_media_assets_origin_type"
      CHECK (origin_type IN ('IMPORTED', 'GENERATED'))
    `);
  }

  async down(queryRunner) {
    await queryRunner.query(`
      LOCK TABLE media_assets IN ACCESS EXCLUSIVE MODE
    `);

    const [result] = await queryRunner.query(`
      SELECT EXISTS (
        SELECT 1
        FROM media_assets
        WHERE origin_type = 'GENERATED'
      ) AS "hasGeneratedAssets"
    `);

    if (result.hasGeneratedAssets) {
      throw new Error(
        'Cannot revert migration while generated media assets exist.'
      );
    }

    await queryRunner.query(`
      ALTER TABLE media_assets
      DROP CONSTRAINT "CHK_media_assets_origin_type"
    `);

    await queryRunner.query(`
      ALTER TABLE media_assets
      ALTER COLUMN origin_type TYPE varchar(8)
    `);

    await queryRunner.query(`
      ALTER TABLE media_assets
      ADD CONSTRAINT "CHK_media_assets_origin_type"
      CHECK (origin_type = 'IMPORTED')
    `);
  }
}
