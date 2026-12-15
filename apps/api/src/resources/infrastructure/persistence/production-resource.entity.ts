import { EntitySchema } from 'typeorm';

export interface ProductionResourceRecord {
  productionId: string;
  assetId: string;
  addedAt: Date;
}

export const ProductionResourceEntity =
  new EntitySchema<ProductionResourceRecord>({
    name: 'ProductionResource',
    tableName: 'production_resources',

    columns: {
      productionId: {
        name: 'production_id',
        type: 'uuid',
        primary: true,
        primaryKeyConstraintName: 'PK_production_resources'
      },
      assetId: {
        name: 'asset_id',
        type: 'uuid',
        primary: true,
        primaryKeyConstraintName: 'PK_production_resources'
      },
      addedAt: {
        name: 'added_at',
        type: 'timestamptz',
        precision: 3
      }
    },

    indices: [
      {
        name: 'IDX_production_resources_asset_id',
        columns: ['assetId']
      }
    ],

    foreignKeys: [
      {
        name: 'FK_production_resources_production_id',
        target: 'Production',
        columnNames: ['productionId'],
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE'
      },
      {
        name: 'FK_production_resources_asset_id',
        target: 'MediaAsset',
        columnNames: ['assetId'],
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE'
      }
    ]
  });
