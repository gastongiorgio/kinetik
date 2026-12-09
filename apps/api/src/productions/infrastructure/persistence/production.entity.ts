import { EntitySchema } from 'typeorm';
import type { ProductionSnapshot } from '../../domain/production.js';

export const ProductionEntity = new EntitySchema<ProductionSnapshot>({
  name: 'Production',
  tableName: 'productions',
  columns: {
    id: {
      type: 'uuid',
      primary: true
    },
    projectId: {
      name: 'project_id',
      type: 'uuid'
    },
    name: {
      type: 'varchar',
      length: 120
    },
    contentType: {
      name: 'content_type',
      type: 'varchar',
      length: 8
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
  uniques: [
    {
      name: 'UQ_productions_id_project_id',
      columns: ['id', 'projectId']
    }
  ],
  checks: [
    {
      name: 'CHK_productions_name',
      expression: "btrim(name) <> ''"
    },
    {
      name: 'CHK_productions_content_type',
      expression: "content_type IN ('REEL', 'STORY', 'CAROUSEL')"
    },
    {
      name: 'CHK_productions_dates',
      expression: 'updated_at >= created_at'
    }
  ],
  indices: [
    {
      name: 'IDX_productions_project_id',
      columns: ['projectId']
    }
  ],
  foreignKeys: [
    {
      name: 'FK_productions_project_id',
      target: 'Project',
      columnNames: ['projectId'],
      referencedColumnNames: ['id'],
      onDelete: 'RESTRICT'
    }
  ]
});
