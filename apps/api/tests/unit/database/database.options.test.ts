import { NarrationResultEntity } from '../../../src/narration/infrastructure/persistence/narration-result.entity.js';
import { createDatabaseOptions } from '../../../src/database/database.options.js';
import { ProductionEntity } from '../../../src/productions/infrastructure/persistence/production.entity.js';
import { ProjectEntity } from '../../../src/projects/infrastructure/persistence/project.entity.js';
import { ProductionDraftEntity } from '../../../src/productions/infrastructure/persistence/production-draft.entity.js';
import { MediaAssetEntity } from '../../../src/resources/infrastructure/persistence/media-asset.entity.js';
import { AssetFileEntity } from '../../../src/resources/infrastructure/persistence/asset-file.entity.js';
import { ProductionResourceEntity } from '../../../src/resources/infrastructure/persistence/production-resource.entity.js';

const databaseConfig = {
  DB_HOST: '127.0.0.1',
  DB_PORT: 5432,
  DB_NAME: 'kinetik_test',
  DB_USER: 'kinetik_test',
  DB_PASSWORD: 'test-password'
};

describe('createDatabaseOptions', () => {
  it('creates PostgreSQL connection options', () => {
    const options = createDatabaseOptions(databaseConfig);

    expect(options.type).toBe('postgres');
    expect(options.host).toBe('127.0.0.1');
    expect(options.port).toBe(5432);
    expect(options.database).toBe('kinetik_test');
    expect(options.username).toBe('kinetik_test');
    expect(options.password).toBe('test-password');
  });

  it('disables automatic schema modifications', () => {
    const options = createDatabaseOptions(databaseConfig);

    expect(options.synchronize).toBe(false);
    expect(options.dropSchema).toBe(false);
    expect(options.migrationsRun).toBe(false);
    expect(options.installExtensions).toBe(false);
  });

  it('registers the application persistence entities', () => {
    const options = createDatabaseOptions(databaseConfig);

    expect(options.entities).toEqual([
      ProjectEntity,
      ProductionEntity,
      ProductionDraftEntity,
      MediaAssetEntity,
      AssetFileEntity,
      ProductionResourceEntity,
      NarrationResultEntity
    ]);
  });

  it('configures the shared migrations directory', () => {
    const options = createDatabaseOptions(databaseConfig);

    expect(options.migrations).toHaveLength(1);
    expect(options.migrations[0]).toMatch(/\/database\/migrations\/\*\.js$/);
  });

  it('configures transactional migrations', () => {
    const options = createDatabaseOptions(databaseConfig);

    expect(options.migrationsTableName).toBe('migrations');
    expect(options.migrationsTransactionMode).toBe('all');
  });

  it('configures connection timeout and logging', () => {
    const options = createDatabaseOptions(databaseConfig);

    expect(options.connectTimeoutMS).toBe(5000);
    expect(options.logging).toBe(false);
  });

  it('does not modify the original configuration', () => {
    const config = { ...databaseConfig };

    createDatabaseOptions(config);

    expect(config).toEqual(databaseConfig);
  });
});
