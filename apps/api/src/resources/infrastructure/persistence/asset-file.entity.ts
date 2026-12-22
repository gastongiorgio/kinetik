import type {
  AssetFileAvailability,
  MediaFileMetadata
} from '@kinetik/contracts';

import { EntitySchema } from 'typeorm';

export interface AssetFileRecord {
  id: string;
  assetId: string;
  storageKey: string;
  originalFileName: string;
  sizeBytes: string;
  checksum: string;
  metadata: MediaFileMetadata;
  availability: AssetFileAvailability;
  createdAt: Date;
}

export const AssetFileEntity = new EntitySchema<AssetFileRecord>({
  name: 'AssetFile',
  tableName: 'asset_files',
  columns: {
    id: {
      type: 'uuid',
      primary: true,
      primaryKeyConstraintName: 'PK_asset_files'
    },
    assetId: {
      name: 'asset_id',
      type: 'uuid'
    },
    storageKey: {
      name: 'storage_key',
      type: 'varchar',
      length: 160
    },
    originalFileName: {
      name: 'original_file_name',
      type: 'varchar',
      length: 255
    },
    sizeBytes: {
      name: 'size_bytes',
      type: 'bigint'
    },
    checksum: {
      type: 'varchar',
      length: 64
    },
    metadata: {
      type: 'jsonb'
    },
    availability: {
      type: 'varchar',
      length: 16
    },
    createdAt: {
      name: 'created_at',
      type: 'timestamptz',
      precision: 3
    }
  },
  uniques: [
    {
      name: 'UQ_asset_files_asset_id_id',
      columns: ['assetId', 'id']
    },
    {
      name: 'UQ_asset_files_asset_id',
      columns: ['assetId']
    },
    {
      name: 'UQ_asset_files_storage_key',
      columns: ['storageKey']
    }
  ],
  checks: [
    {
      name: 'CHK_asset_files_storage_key',
      expression: "btrim(storage_key) <> ''"
    },
    {
      name: 'CHK_asset_files_original_file_name',
      expression: "btrim(original_file_name) <> ''"
    },
    {
      name: 'CHK_asset_files_size',
      expression: 'size_bytes BETWEEN 1 AND 9007199254740991'
    },
    {
      name: 'CHK_asset_files_checksum',
      expression: "checksum ~ '^[0-9a-fA-F]{64}$'"
    },
    {
      name: 'CHK_asset_files_metadata',
      expression: `
          jsonb_typeof(metadata) = 'object'
          AND COALESCE(metadata ->> 'mediaType', '')
            IN ('IMAGE', 'VIDEO', 'AUDIO')
        `
    },
    {
      name: 'CHK_asset_files_availability',
      expression: `
          availability IN (
            'AVAILABLE',
            'DELETION_PENDING',
            'DELETED'
          )
        `
    }
  ],
  foreignKeys: [
    {
      name: 'FK_asset_files_asset_id',
      target: 'MediaAsset',
      columnNames: ['assetId'],
      referencedColumnNames: ['id'],
      onDelete: 'RESTRICT'
    }
  ]
});
