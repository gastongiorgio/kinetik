export class CreateNarrationResults1797942600000 {
  name = 'CreateNarrationResults1797942600000';

  async up(queryRunner) {
    await queryRunner.query(`
      ALTER TABLE asset_files
      ADD CONSTRAINT "UQ_asset_files_asset_id_id"
      UNIQUE (asset_id, id)
    `);

    await queryRunner.query(`
      CREATE TABLE narration_results (
        id uuid NOT NULL,
        production_id uuid NOT NULL,
        kind varchar(32) NOT NULL,
        audio_asset_id uuid NOT NULL,
        asset_file_id uuid NOT NULL,
        compatibility_key varchar(64) NOT NULL,
        schema_version integer NOT NULL,
        output jsonb NOT NULL,
        created_at timestamptz(3) NOT NULL,

        CONSTRAINT "PK_narration_results"
          PRIMARY KEY (id),

        CONSTRAINT "FK_narration_results_production"
          FOREIGN KEY (production_id)
          REFERENCES productions (id)
          ON DELETE RESTRICT,

        CONSTRAINT "FK_narration_results_audio_file"
          FOREIGN KEY (audio_asset_id, asset_file_id)
          REFERENCES asset_files (asset_id, id)
          ON DELETE RESTRICT,

        CONSTRAINT "CHK_narration_results_kind"
          CHECK (kind IN ('SPEECH_SYNTHESIS', 'SUBTITLE_GENERATION')),

        CONSTRAINT "CHK_narration_results_compatibility_key"
          CHECK (compatibility_key ~ '^[0-9a-f]{64}$'),

        CONSTRAINT "CHK_narration_results_schema_version"
          CHECK (schema_version >= 1),

        CONSTRAINT "CHK_narration_results_output"
          CHECK (jsonb_typeof(output) = 'object')
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_narration_results_production_created"
      ON narration_results (production_id, created_at)
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_narration_results_compatibility"
      ON narration_results (
        production_id,
        kind,
        compatibility_key,
        created_at
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_narration_results_audio_file"
      ON narration_results (audio_asset_id, asset_file_id)
    `);
  }

  async down(queryRunner) {
    await queryRunner.query(`
      LOCK TABLE narration_results IN ACCESS EXCLUSIVE MODE
    `);

    const [result] = await queryRunner.query(`
      SELECT EXISTS (
        SELECT 1 FROM narration_results
      ) AS "hasResults"
    `);

    if (result.hasResults) {
      throw new Error(
        'Cannot revert migration while narration results exist.'
      );
    }

    await queryRunner.query(`
      DROP TABLE narration_results
    `);

    await queryRunner.query(`
      ALTER TABLE asset_files
      DROP CONSTRAINT "UQ_asset_files_asset_id_id"
    `);
  }
}
