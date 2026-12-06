import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { DataSource } from 'typeorm';
import { validateEnv } from '../config/env.schema.js';
import { createDatabaseOptions } from './database.options.js';

if (process.env.NODE_ENV === 'test' || process.env.VITEST === 'true') {
  throw new Error('Development migrations cannot run in the test environment');
}

const config = validateEnv(
  parseEnv(readFileSync(new URL('../../.env', import.meta.url), 'utf8'))
);

if (
  config.NODE_ENV !== 'development' ||
  config.DB_NAME !== 'kinetik' ||
  config.DB_USER !== 'kinetik_app' ||
  config.DB_HOST !== '127.0.0.1' ||
  config.DB_PORT !== 5432
) {
  throw new Error('Invalid development database configuration');
}

export default new DataSource(createDatabaseOptions(config));
