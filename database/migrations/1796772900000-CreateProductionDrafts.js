export class CreateProductionDrafts1796772900000 {
  name = 'CreateProductionDrafts1796772900000';

  async up(queryRunner) {
    await queryRunner.query(`
      CREATE TABLE production_drafts (
        production_id uuid NOT NULL,
        composition jsonb NOT NULL,
        revision integer NOT NULL,
        created_at timestamptz(3) NOT NULL,
        updated_at timestamptz(3) NOT NULL,

        CONSTRAINT "PK_production_drafts"
          PRIMARY KEY (production_id),

        CONSTRAINT "FK_production_drafts_production_id"
          FOREIGN KEY (production_id)
          REFERENCES productions (id)
          ON DELETE RESTRICT,

        CONSTRAINT "CHK_production_drafts_composition"
          CHECK (jsonb_typeof(composition) = 'object'),

        CONSTRAINT "CHK_production_drafts_revision"
          CHECK (revision >= 1),

        CONSTRAINT "CHK_production_drafts_dates"
          CHECK (updated_at >= created_at)
      )
    `);
  }

  async down(queryRunner) {
    await queryRunner.query('DROP TABLE production_drafts');
  }
}