import { tmpdir } from 'node:os';
import { join, parse, resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { validateEnv } from '../../../src/config/env.schema.js';

const validConfig = {
  NODE_ENV: 'development',
  DB_HOST: '127.0.0.1',
  DB_PORT: '5432',
  DB_NAME: 'kinetik',
  DB_USER: 'kinetik_app',
  DB_PASSWORD: 'test-password'
};

describe('Media environment configuration', () => {
  it('uses the default media import size limit', () => {
    const result = validateEnv(validConfig);

    expect(result.MEDIA_MAX_IMPORT_BYTES).toBe(536_870_912);

    expect(result.MEDIA_STORAGE_ROOT).toBeUndefined();
  });

  it('accepts a configured absolute storage root', () => {
    const path = resolve(join(tmpdir(), 'kinetik-media-test'));

    const result = validateEnv({
      ...validConfig,
      MEDIA_STORAGE_ROOT: path
    });

    expect(result.MEDIA_STORAGE_ROOT).toBe(path);
  });

  it.each(['', '.', 'relative/path', parse(resolve(tmpdir())).root])(
    'rejects invalid storage roots %#',
    (path) => {
      expect(() =>
        validateEnv({
          ...validConfig,
          MEDIA_STORAGE_ROOT: path
        })
      ).toThrow('MEDIA_STORAGE_ROOT');
    }
  );

  it.each(['1', '1048576', '536870912'])(
    'accepts configured file size limit %s',
    (value) => {
      const result = validateEnv({
        ...validConfig,
        MEDIA_MAX_IMPORT_BYTES: value
      });

      expect(result.MEDIA_MAX_IMPORT_BYTES).toBe(Number(value));
    }
  );

  it.each(['', '0', '-1', '1.5', 'invalid', '536870913'])(
    'rejects invalid file size limits %#',
    (value) => {
      expect(() =>
        validateEnv({
          ...validConfig,
          MEDIA_MAX_IMPORT_BYTES: value
        })
      ).toThrow('MEDIA_MAX_IMPORT_BYTES');
    }
  );
});
