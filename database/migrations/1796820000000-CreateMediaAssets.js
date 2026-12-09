export class CreateMediaAssets1796820000000 {
  name = 'CreateMediaAssets1796820000000';

  async up(queryRunner) {
    await queryRunner.query(`
      ALTER TABLE productions
      ADD CONSTRAINT "UQ_productions_id_project_id"
      UNIQUE (id, project_id)
    `);

    await queryRunner.query(`
      CREATE TABLE media_assets (
        id uuid NOT NULL,
        scope_type varchar(10) NOT NULL,
        project_id uuid,
        production_id uuid,
        name varchar(120) NOT NULL,
        description varchar(2000),
        origin_type varchar(8) NOT NULL,
        license_info varchar(2000),
        created_at timestamptz(3) NOT NULL,
        updated_at timestamptz(3) NOT NULL,

        CONSTRAINT "PK_media_assets"
          PRIMARY KEY (id),

        CONSTRAINT "FK_media_assets_project_id"
          FOREIGN KEY (project_id)
          REFERENCES projects (id)
          ON DELETE RESTRICT,

        CONSTRAINT "FK_media_assets_production_project"
          FOREIGN KEY (production_id, project_id)
          REFERENCES productions (id, project_id)
          ON DELETE RESTRICT,

        CONSTRAINT "CHK_media_assets_scope"
          CHECK (
            (
              scope_type = 'GLOBAL'
              AND project_id IS NULL
              AND production_id IS NULL
            )
            OR (
              scope_type = 'PROJECT'
              AND project_id IS NOT NULL
              AND production_id IS NULL
            )
            OR (
              scope_type = 'PRODUCTION'
              AND project_id IS NOT NULL
              AND production_id IS NOT NULL
            )
          ),

        CONSTRAINT "CHK_media_assets_name"
          CHECK (btrim(name) <> ''),

        CONSTRAINT "CHK_media_assets_description"
          CHECK (
            description IS NULL
            OR btrim(description) <> ''
          ),

        CONSTRAINT "CHK_media_assets_license_info"
          CHECK (
            license_info IS NULL
            OR btrim(license_info) <> ''
          ),

        CONSTRAINT "CHK_media_assets_origin_type"
          CHECK (origin_type = 'IMPORTED'),

        CONSTRAINT "CHK_media_assets_dates"
          CHECK (updated_at >= created_at)
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_media_assets_project_id"
      ON media_assets (project_id)
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_media_assets_production_id"
      ON media_assets (production_id)
    `);

    await queryRunner.query(`
      CREATE TABLE asset_files (
        id uuid NOT NULL,
        asset_id uuid NOT NULL,
        storage_key varchar(160) NOT NULL,
        original_file_name varchar(255) NOT NULL,
        size_bytes bigint NOT NULL,
        checksum varchar(64) NOT NULL,
        metadata jsonb NOT NULL,
        availability varchar(16) NOT NULL,
        created_at timestamptz(3) NOT NULL,

        CONSTRAINT "PK_asset_files"
          PRIMARY KEY (id),

        CONSTRAINT "FK_asset_files_asset_id"
          FOREIGN KEY (asset_id)
          REFERENCES media_assets (id)
          ON DELETE RESTRICT,

        CONSTRAINT "UQ_asset_files_asset_id"
          UNIQUE (asset_id),

        CONSTRAINT "UQ_asset_files_storage_key"
          UNIQUE (storage_key),

        CONSTRAINT "CHK_asset_files_storage_key"
          CHECK (btrim(storage_key) <> ''),

        CONSTRAINT "CHK_asset_files_original_file_name"
          CHECK (btrim(original_file_name) <> ''),

        CONSTRAINT "CHK_asset_files_size"
          CHECK (
            size_bytes BETWEEN 1 AND 9007199254740991
          ),

        CONSTRAINT "CHK_asset_files_checksum"
          CHECK (checksum ~ '^[0-9a-fA-F]{64}$'),

        CONSTRAINT "CHK_asset_files_metadata"
          CHECK (
            jsonb_typeof(metadata) = 'object'
            AND COALESCE(metadata ->> 'mediaType', '')
              IN ('IMAGE', 'VIDEO', 'AUDIO')
          ),

        CONSTRAINT "CHK_asset_files_availability"
          CHECK (
            availability IN (
              'AVAILABLE',
              'DELETION_PENDING',
              'DELETED'
            )
          )
      )
    `);
  }

  async down(queryRunner) {
    await queryRunner.query('DROP TABLE asset_files');

    await queryRunner.query('DROP TABLE media_assets');

    await queryRunner.query(`
      ALTER TABLE productions
      DROP CONSTRAINT "UQ_productions_id_project_id"
    `);
  }
}