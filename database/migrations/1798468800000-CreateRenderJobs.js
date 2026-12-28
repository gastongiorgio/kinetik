export class CreateRenderJobs1798468800000 {
  name = "CreateRenderJobs1798468800000";

  async up(runner) {
    await runner.query(`
      CREATE TABLE production_versions (
        id uuid PRIMARY KEY,
        production_id uuid NOT NULL REFERENCES productions(id) ON DELETE RESTRICT,
        version_number integer NOT NULL CHECK (version_number > 0),
        draft_revision integer NOT NULL CHECK (draft_revision > 0),
        composition jsonb NOT NULL CHECK (jsonb_typeof(composition) = 'object'),
        hash varchar(64) NOT NULL CHECK (hash ~ '^[0-9a-f]{64}$'),
        created_at timestamptz(3) NOT NULL DEFAULT clock_timestamp(),
        UNIQUE (production_id,version_number),
        UNIQUE (production_id,draft_revision,hash)
      );
      CREATE FUNCTION reject_version_update() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        RAISE EXCEPTION 'Production versions are immutable';
      END;
      $$;
      CREATE TRIGGER immutable_version BEFORE UPDATE ON production_versions
        FOR EACH ROW EXECUTE FUNCTION reject_version_update();

      CREATE TABLE production_jobs (
        id uuid PRIMARY KEY,
        version_id uuid NOT NULL REFERENCES production_versions(id) ON DELETE RESTRICT,
        status text NOT NULL DEFAULT 'PENDING' CHECK (status IN
          ('PENDING','RUNNING','COMPLETED','FAILED','INTERRUPTED','CANCELLED')),
        progress smallint DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
        created_at timestamptz(3) NOT NULL DEFAULT clock_timestamp(),
        started_at timestamptz(3),
        finished_at timestamptz(3),
        cancellation_requested_at timestamptz(3),
        error_code varchar(80),
        CHECK ((status IN ('PENDING','RUNNING')) = (finished_at IS NULL)),
        CHECK (status <> 'PENDING' OR (started_at IS NULL AND progress IS NOT DISTINCT FROM 0)),
        CHECK (status NOT IN ('RUNNING','FAILED','COMPLETED') OR started_at IS NOT NULL),
        CHECK ((status = 'COMPLETED') = (progress IS NOT DISTINCT FROM 100)),
        CHECK (started_at >= created_at AND finished_at >= COALESCE(started_at,created_at))
      );
      CREATE INDEX production_jobs_version ON production_jobs(version_id);
      CREATE UNIQUE INDEX one_active_render ON production_jobs ((1))
        WHERE status IN ('PENDING','RUNNING');
      CREATE TABLE render_file_reservations (
        file_id uuid NOT NULL REFERENCES asset_files(id) ON DELETE RESTRICT,
        job_id uuid NOT NULL REFERENCES production_jobs(id) ON DELETE RESTRICT,
        PRIMARY KEY(file_id,job_id)
      );
    `);
  }

  async down(runner) {
    await runner.query(`
      LOCK TABLE production_versions IN ACCESS EXCLUSIVE MODE;
      DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM production_versions) THEN
          RAISE EXCEPTION 'Cannot revert while production versions exist';
        END IF;
      END;
      $$;
      DROP TABLE render_file_reservations;
      DROP TABLE production_jobs;
      DROP TABLE production_versions;
      DROP FUNCTION reject_version_update();
    `);
  }
}
