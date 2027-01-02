export class AddRenderResultDeletion1798555200002 {
  name = "AddRenderResultDeletion1798555200002";

  async up(runner) {
    await runner.query(`
      ALTER TABLE production_jobs
        ADD COLUMN deletion_requested_at timestamptz(3),
        ADD COLUMN deleted_at timestamptz(3),
        ADD CONSTRAINT production_job_deletion_valid CHECK (
          (deletion_requested_at IS NULL AND deleted_at IS NULL)
          OR (deletion_requested_at IS NOT NULL
              AND status='COMPLETED'
              AND review_status IS NOT DISTINCT FROM 'REJECTED'
              AND reviewed_at IS NOT NULL
              AND deletion_requested_at >= reviewed_at
              AND (deleted_at IS NULL OR deleted_at >= deletion_requested_at))
        );
    `);
  }

  async down(runner) {
    await runner.query(`
      LOCK TABLE production_jobs IN ACCESS EXCLUSIVE MODE;
      DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM production_jobs WHERE deletion_requested_at IS NOT NULL) THEN
          RAISE EXCEPTION 'Cannot revert after render result deletion has been requested';
        END IF;
      END;
      $$;
      ALTER TABLE production_jobs
        DROP CONSTRAINT production_job_deletion_valid,
        DROP COLUMN deleted_at,
        DROP COLUMN deletion_requested_at;
    `);
  }
}
