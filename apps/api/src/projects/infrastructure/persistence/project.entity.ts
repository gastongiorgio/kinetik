import { EntitySchema } from 'typeorm';
import type { ProjectSnapshot } from '../../domain/project.js';

export const ProjectEntity = new EntitySchema<ProjectSnapshot>({
  name: 'Project',
  tableName: 'projects',
  columns: {
    id: {
      type: 'uuid',
      primary: true
    },
    name: {
      type: 'varchar',
      length: 120
    },
    description: {
      type: 'varchar',
      length: 2000,
      nullable: true
    },
    niche: {
      type: 'varchar',
      length: 120,
      nullable: true
    },
    status: {
      type: 'varchar',
      length: 8,
      default: 'ACTIVE'
    },
    createdAt: {
      name: 'created_at',
      type: 'timestamptz',
      precision: 3
    },
    updatedAt: {
      name: 'updated_at',
      type: 'timestamptz',
      precision: 3
    }
  },
  checks: [
    {
      name: 'CHK_projects_name',
      expression: "btrim(name) <> ''"
    },
    {
      name: 'CHK_projects_description',
      expression: "description IS NULL OR btrim(description) <> ''"
    },
    {
      name: 'CHK_projects_niche',
      expression: "niche IS NULL OR btrim(niche) <> ''"
    },
    {
      name: 'CHK_projects_status',
      expression: "status IN ('ACTIVE', 'ARCHIVED')"
    },
    {
      name: 'CHK_projects_dates',
      expression: 'updated_at >= created_at'
    }
  ]
});
