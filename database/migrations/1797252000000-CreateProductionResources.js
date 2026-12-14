export class CreateProductionResources1797252000000 {
  name = 'CreateProductionResources1797252000000';

  async up(queryRunner) {
    await queryRunner.query(`
      CREATE TABLE production_resources (
        production_id uuid NOT NULL,
        asset_id uuid NOT NULL,
        added_at timestamptz(3) NOT NULL,

        CONSTRAINT "PK_production_resources"
          PRIMARY KEY (production_id, asset_id),

        CONSTRAINT "FK_production_resources_production_id"
          FOREIGN KEY (production_id)
          REFERENCES productions (id)
          ON DELETE CASCADE,

        CONSTRAINT "FK_production_resources_asset_id"
          FOREIGN KEY (asset_id)
          REFERENCES media_assets (id)
          ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_production_resources_asset_id"
      ON production_resources (asset_id)
    `);

    await queryRunner.query(`
      INSERT INTO production_resources (
        production_id,
        asset_id,
        added_at
      )
      SELECT DISTINCT
        p.id,
        a.id,
        d.updated_at
      FROM production_drafts d

      INNER JOIN productions p
        ON p.id = d.production_id

      CROSS JOIN LATERAL jsonb_array_elements(
        CASE
          WHEN jsonb_typeof(d.composition -> 'resources') = 'array'
            THEN d.composition -> 'resources'
          ELSE '[]'::jsonb
        END
      ) AS resource(value)

      INNER JOIN asset_files f
        ON lower(resource.value ->> 'assetFileId') = f.id::text

      INNER JOIN media_assets a
        ON a.id = f.asset_id

      WHERE f.availability = 'AVAILABLE'

        AND lower(resource.value ->> 'checksum')
          = lower(f.checksum)

        AND resource.value ->> 'mediaType'
          = f.metadata ->> 'mediaType'

        AND (
          a.scope_type = 'GLOBAL'

          OR (
            a.scope_type = 'PROJECT'
            AND a.project_id = p.project_id
          )

          OR (
            a.scope_type = 'PRODUCTION'
            AND a.project_id = p.project_id
            AND a.production_id = p.id
          )
        )

      ON CONFLICT (production_id, asset_id)
      DO NOTHING
    `);
  }

  async down(queryRunner) {
    await queryRunner.query(
      'DROP TABLE production_resources'
    );
  }
}
