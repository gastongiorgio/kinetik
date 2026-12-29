export class AddRenderReviews1798555200000 {
  name = "AddRenderReviews1798555200000";

  async up(runner) {
    await runner.query(`
      ALTER TABLE production_jobs
        ADD COLUMN review_status text,
        ADD COLUMN review_notes text,
        ADD COLUMN reviewed_at timestamptz(3),
        ADD CONSTRAINT production_job_review_valid CHECK (
          (review_status IS NULL AND review_notes IS NULL AND reviewed_at IS NULL)
          OR (status = 'COMPLETED' AND review_status IS NOT NULL
              AND review_status IN ('APPROVED','REJECTED')
              AND reviewed_at IS NOT NULL AND reviewed_at >= finished_at
              AND (review_notes IS NULL OR char_length(review_notes) <= 1000))
        );
    `);
  }

  async down(runner) {
    await runner.query(`
      LOCK TABLE production_jobs IN ACCESS EXCLUSIVE MODE;
      DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM production_jobs WHERE review_status IS NOT NULL) THEN
          RAISE EXCEPTION 'Cannot revert while render reviews exist';
        END IF;
      END;
      $$;
      ALTER TABLE production_jobs
        DROP CONSTRAINT production_job_review_valid,
        DROP COLUMN reviewed_at,
        DROP COLUMN review_notes,
        DROP COLUMN review_status;
    `);
  }
}
