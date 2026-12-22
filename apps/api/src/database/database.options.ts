import { NarrationResultEntity } from '../narration/infrastructure/persistence/narration-result.entity.js';
import { fileURLToPath } from 'node:url';
import type { DataSourceOptions } from 'typeorm';
import type { EnvironmentVariables } from '../config/env.schema.js';
import { ProductionEntity } from '../productions/infrastructure/persistence/production.entity.js';
import { ProjectEntity } from '../projects/infrastructure/persistence/project.entity.js';
import { ProductionDraftEntity } from '../productions/infrastructure/persistence/production-draft.entity.js';
import { MediaAssetEntity } from '../resources/infrastructure/persistence/media-asset.entity.js';
import { AssetFileEntity } from '../resources/infrastructure/persistence/asset-file.entity.js';
import { ProductionResourceEntity } from '../resources/infrastructure/persistence/production-resource.entity.js';

type DatabaseEnvironment = Pick<
  EnvironmentVariables,
  'DB_HOST' | 'DB_PORT' | 'DB_NAME' | 'DB_USER' | 'DB_PASSWORD'
>;

const migrationsPath = fileURLToPath(
  new URL('../../../../database/migrations/', import.meta.url)
).replaceAll('\\', '/');

export function createDatabaseOptions(config: DatabaseEnvironment) {
  return {
    type: 'postgres',
    host: config.DB_HOST,
    port: config.DB_PORT,
    database: config.DB_NAME,
    username: config.DB_USER,
    password: config.DB_PASSWORD,
    synchronize: false,
    dropSchema: false,
    migrationsRun: false,
    installExtensions: false,
    logging: false,
    connectTimeoutMS: 5000,
    entities: [
      ProjectEntity,
      ProductionEntity,
      ProductionDraftEntity,
      MediaAssetEntity,
      AssetFileEntity,
      ProductionResourceEntity,
      NarrationResultEntity
    ],
    migrations: [`${migrationsPath}*.js`],
    migrationsTableName: 'migrations',
    migrationsTransactionMode: 'all'
  } satisfies DataSourceOptions;
}
