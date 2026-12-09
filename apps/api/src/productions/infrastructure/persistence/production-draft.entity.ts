import { EntitySchema } from 'typeorm';

import type { ProductionDraftSnapshot } from '../../domain/production-draft.js';

export const ProductionDraftEntity = new EntitySchema<ProductionDraftSnapshot>({
  name: 'ProductionDraft',
  tableName: 'production_drafts',
  columns: {
    productionId: {
      name: 'production_id',
      type: 'uuid',
      primary: true,
      primaryKeyConstraintName: 'PK_production_drafts'
    },
    composition: {
      type: 'jsonb'
    },
    revision: {
      type: 'integer'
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
      name: 'CHK_production_drafts_composition',
      expression: "jsonb_typeof(composition) = 'object'"
    },
    {
      name: 'CHK_production_drafts_revision',
      expression: 'revision >= 1'
    },
    {
      name: 'CHK_production_drafts_dates',
      expression: 'updated_at >= created_at'
    }
  ],
  foreignKeys: [
    {
      name: 'FK_production_drafts_production_id',
      target: 'Production',
      columnNames: ['productionId'],
      referencedColumnNames: ['id'],
      onDelete: 'RESTRICT'
    }
  ]
});
