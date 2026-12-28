import type { MediaAssetOrigin, MediaAssetScope } from '@kinetik/contracts';
import { EntitySchema } from 'typeorm';

export interface MediaAssetRecord {
  id: string;
  scopeType: MediaAssetScope['type'];
  projectId: string | null;
  productionId: string | null;
  name: string;
  description: string | null;
  originType: MediaAssetOrigin;
  licenseInfo: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export const MediaAssetEntity = new EntitySchema<MediaAssetRecord>({
  name: 'MediaAsset',
  tableName: 'media_assets',
  columns: {
    id: {
      type: 'uuid',
      primary: true,
      primaryKeyConstraintName: 'PK_media_assets'
    },
    scopeType: {
      name: 'scope_type',
      type: 'varchar',
      length: 10
    },
    projectId: {
      name: 'project_id',
      type: 'uuid',
      nullable: true
    },
    productionId: {
      name: 'production_id',
      type: 'uuid',
      nullable: true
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
    originType: {
      name: 'origin_type',
      type: 'varchar',
      length: 9
    },
    licenseInfo: {
      name: 'license_info',
      type: 'varchar',
      length: 2000,
      nullable: true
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
      name: 'CHK_media_assets_scope',
      expression: `
          (
            scope_type = 'GLOBAL'
            AND project_id IS NULL
            AND production_id IS NULL
          )
          OR (
            scope_type = 'PROJECT'
            AND project_id IS NOT NULL
            AND production_id IS NULL
          )
          OR (
            scope_type = 'PRODUCTION'
            AND project_id IS NOT NULL
            AND production_id IS NOT NULL
          )
        `
    },
    {
      name: 'CHK_media_assets_name',
      expression: "btrim(name) <> ''"
    },
    {
      name: 'CHK_media_assets_description',
      expression: "description IS NULL OR btrim(description) <> ''"
    },
    {
      name: 'CHK_media_assets_license_info',
      expression: "license_info IS NULL OR btrim(license_info) <> ''"
    },
    {
      name: 'CHK_media_assets_origin_type',
      expression: "origin_type IN ('IMPORTED', 'GENERATED')"
    },
    {
      name: 'CHK_media_assets_dates',
      expression: 'updated_at >= created_at'
    }
  ],
  indices: [
    {
      name: 'IDX_media_assets_project_id',
      columns: ['projectId']
    },
    {
      name: 'IDX_media_assets_production_id',
      columns: ['productionId']
    }
  ],
  foreignKeys: [
    {
      name: 'FK_media_assets_project_id',
      target: 'Project',
      columnNames: ['projectId'],
      referencedColumnNames: ['id'],
      onDelete: 'RESTRICT'
    },
    {
      name: 'FK_media_assets_production_project',
      target: 'Production',
      columnNames: ['productionId', 'projectId'],
      referencedColumnNames: ['id', 'projectId'],
      onDelete: 'RESTRICT'
    }
  ]
});
