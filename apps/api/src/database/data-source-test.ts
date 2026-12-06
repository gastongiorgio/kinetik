import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { DataSource } from 'typeorm';
import { validateEnv } from '../config/env.schema.js';
import { createDatabaseOptions } from './database.options.js';

const testEnv = parseEnv(
  readFileSync(new URL('../../.env.test', import.meta.url), 'utf8')
);

const config = validateEnv({
  NODE_ENV: 'test',
  DB_HOST: '127.0.0.1',
  DB_PORT: '5432',
  DB_NAME: 'kinetik_test',
  DB_USER: 'kinetik_test',
  DB_PASSWORD: testEnv.DB_PASSWORD
});

export default new DataSource(createDatabaseOptions(config));
