import type { NarrationOperationKind } from '@kinetik/contracts';

import { EntitySchema } from 'typeorm';

export const NARRATION_RESULT_SCHEMA_VERSION = 1;

export interface NarrationResultRecord {
  id: string;
  productionId: string;
  kind: NarrationOperationKind;
  audioAssetId: string;
  assetFileId: string;
  compatibilityKey: string;
  schemaVersion: number;
  output: unknown;
  createdAt: Date;
}

export const NarrationResultEntity = new EntitySchema<NarrationResultRecord>({
  name: 'NarrationResult',
  tableName: 'narration_results',

  columns: {
    id: {
      type: 'uuid',
      primary: true,
      primaryKeyConstraintName: 'PK_narration_results'
    },
    productionId: {
      name: 'production_id',
      type: 'uuid'
    },
    kind: {
      type: 'varchar',
      length: 32
    },
    audioAssetId: {
      name: 'audio_asset_id',
      type: 'uuid'
    },
    assetFileId: {
      name: 'asset_file_id',
      type: 'uuid'
    },
    compatibilityKey: {
      name: 'compatibility_key',
      type: 'varchar',
      length: 64
    },
    schemaVersion: {
      name: 'schema_version',
      type: 'integer'
    },
    output: {
      type: 'jsonb'
    },
    createdAt: {
      name: 'created_at',
      type: 'timestamptz',
      precision: 3
    }
  },

  checks: [
    {
      name: 'CHK_narration_results_kind',
      expression: "kind IN ('SPEECH_SYNTHESIS', 'SUBTITLE_GENERATION')"
    },
    {
      name: 'CHK_narration_results_compatibility_key',
      expression: "compatibility_key ~ '^[0-9a-f]{64}$'"
    },
    {
      name: 'CHK_narration_results_schema_version',
      expression: 'schema_version >= 1'
    },
    {
      name: 'CHK_narration_results_output',
      expression: "jsonb_typeof(output) = 'object'"
    }
  ],

  indices: [
    {
      name: 'IDX_narration_results_production_created',
      columns: ['productionId', 'createdAt']
    },
    {
      name: 'IDX_narration_results_compatibility',
      columns: ['productionId', 'kind', 'compatibilityKey', 'createdAt']
    },
    {
      name: 'IDX_narration_results_audio_file',
      columns: ['audioAssetId', 'assetFileId']
    }
  ],

  foreignKeys: [
    {
      name: 'FK_narration_results_production',
      target: 'Production',
      columnNames: ['productionId'],
      referencedColumnNames: ['id'],
      onDelete: 'RESTRICT'
    },
    {
      name: 'FK_narration_results_audio_file',
      target: 'AssetFile',
      columnNames: ['audioAssetId', 'assetFileId'],
      referencedColumnNames: ['assetId', 'id'],
      onDelete: 'RESTRICT'
    }
  ]
});
