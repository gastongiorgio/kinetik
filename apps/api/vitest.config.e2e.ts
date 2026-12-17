import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { defineConfig } from 'vitest/config';

const testEnv = parseEnv(
  readFileSync(new URL('./.env.test', import.meta.url), 'utf8')
);

if (!testEnv.DB_PASSWORD) {
  throw new Error('DB_PASSWORD must be configured in .env.test');
}

export default defineConfig({
  resolve: {
    tsconfigPaths: true
  },
  test: {
    globals: true,
    // E2E suites share the same PostgreSQL test database.
    fileParallelism: false,
    root: './',
    include: ['tests/e2e/**/*.test.ts'],
    env: {
      NODE_ENV: 'test',
      PORT: '3000',
      DB_HOST: '127.0.0.1',
      DB_PORT: '5432',
      DB_NAME: 'kinetik_test',
      DB_USER: 'kinetik_test',
      DB_PASSWORD: testEnv.DB_PASSWORD,
      MEDIA_MAX_IMPORT_BYTES: '1048576'
    }
  }
});
