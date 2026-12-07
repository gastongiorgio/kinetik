export class CreateProjects1796601600000 {
  name = 'CreateProjects1796601600000';

  async up(queryRunner) {
    await queryRunner.query(`
      CREATE TABLE projects (
        id UUID NOT NULL,
        name VARCHAR(120) NOT NULL,
        description VARCHAR(2000),
        niche VARCHAR(120),
        status VARCHAR(8) NOT NULL DEFAULT 'ACTIVE',
        created_at TIMESTAMPTZ(3) NOT NULL,
        updated_at TIMESTAMPTZ(3) NOT NULL,

        CONSTRAINT "PK_projects"
          PRIMARY KEY (id),

        CONSTRAINT "CHK_projects_name"
          CHECK (btrim(name) <> ''),

        CONSTRAINT "CHK_projects_description"
          CHECK (description IS NULL OR btrim(description) <> ''),

        CONSTRAINT "CHK_projects_niche"
          CHECK (niche IS NULL OR btrim(niche) <> ''),

        CONSTRAINT "CHK_projects_status"
          CHECK (status IN ('ACTIVE', 'ARCHIVED')),

        CONSTRAINT "CHK_projects_dates"
          CHECK (updated_at >= created_at)
      )
    `);
  }

  async down(queryRunner) {
    await queryRunner.query('DROP TABLE projects');
  }
}