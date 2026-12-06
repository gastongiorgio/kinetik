import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['tests/e2e/**/*.test.ts'],
    env: {
      NODE_ENV: 'test',
      PORT: '3000',
      DB_HOST: '127.0.0.1',
      DB_PORT: '5432',
      DB_NAME: 'kinetik_test',
      DB_USER: 'kinetik_test',
      DB_PASSWORD: 'test-password'
    }
  }
});
