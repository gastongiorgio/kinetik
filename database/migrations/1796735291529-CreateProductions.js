export class CreateProductions1796735291529 {
  name = 'CreateProductions1796735291529';

  async up(queryRunner) {
    await queryRunner.query(`
      CREATE TABLE productions (
        id uuid NOT NULL,
        project_id uuid NOT NULL,
        name varchar(120) NOT NULL,
        content_type varchar(8) NOT NULL,
        created_at timestamptz(3) NOT NULL,
        updated_at timestamptz(3) NOT NULL,

        CONSTRAINT "PK_productions"
          PRIMARY KEY (id),

        CONSTRAINT "FK_productions_project_id"
          FOREIGN KEY (project_id)
          REFERENCES projects (id)
          ON DELETE RESTRICT,

        CONSTRAINT "CHK_productions_name"
          CHECK (btrim(name) <> ''),

        CONSTRAINT "CHK_productions_content_type"
          CHECK (content_type IN ('REEL', 'STORY', 'CAROUSEL')),

        CONSTRAINT "CHK_productions_dates"
          CHECK (updated_at >= created_at)
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_productions_project_id"
      ON productions (project_id)
    `);
  }

  async down(queryRunner) {
    await queryRunner.query('DROP TABLE productions');
  }
}
