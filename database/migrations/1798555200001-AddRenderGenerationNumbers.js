export class AddRenderGenerationNumbers1798555200001 {
  name = "AddRenderGenerationNumbers1798555200001";

  async up(runner) {
    await runner.query(`
      ALTER TABLE production_jobs ADD COLUMN generation_number integer;
      WITH numbered AS (
        SELECT j.id, row_number() OVER (
          PARTITION BY v.production_id ORDER BY j.created_at,j.id
        ) AS generation_number
        FROM production_jobs j
        JOIN production_versions v ON v.id=j.version_id
      )
      UPDATE production_jobs j SET generation_number=n.generation_number::integer
      FROM numbered n WHERE n.id=j.id;
      ALTER TABLE production_jobs
        ALTER COLUMN generation_number SET NOT NULL,
        ADD CONSTRAINT production_job_generation_positive CHECK (generation_number > 0);
    `);
  }

  async down(runner) {
    await runner.query(`
      LOCK TABLE production_jobs IN ACCESS EXCLUSIVE MODE;
      DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM production_jobs) THEN
          RAISE EXCEPTION 'Cannot revert while numbered render jobs exist';
        END IF;
      END;
      $$;
      ALTER TABLE production_jobs
        DROP CONSTRAINT production_job_generation_positive,
        DROP COLUMN generation_number;
    `);
  }
}
