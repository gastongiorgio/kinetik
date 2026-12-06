import { validateEnv } from '../../../src/config/env.schema.js';

const validConfig = {
  NODE_ENV: 'development',
  PORT: '3000',
  DB_HOST: '127.0.0.1',
  DB_PORT: '5432',
  DB_NAME: 'kinetik_test',
  DB_USER: 'kinetik_test',
  DB_PASSWORD: 'test-password'
};

describe('validateEnv', () => {
  it('accepts valid environment variables', () => {
    const result = validateEnv(validConfig);

    expect(result.DB_NAME).toBe('kinetik_test');
    expect(result.DB_USER).toBe('kinetik_test');
  });

  it('converts ports to numbers', () => {
    const result = validateEnv(validConfig);

    expect(result.PORT).toBe(3000);
    expect(result.DB_PORT).toBe(5432);
  });

  it('applies default configuration values', () => {
    const result = validateEnv({
      DB_NAME: 'kinetik_test',
      DB_USER: 'kinetik_test',
      DB_PASSWORD: 'test-password'
    });

    expect(result.NODE_ENV).toBe('development');
    expect(result.PORT).toBe(3000);
    expect(result.DB_HOST).toBe('127.0.0.1');
    expect(result.DB_PORT).toBe(5432);
  });

  it.each(['abc', '0', '-1', '65536', '3.5', ''])(
    'rejects invalid HTTP port %s',
    (port) => {
      expect(() => validateEnv({ ...validConfig, PORT: port })).toThrow('PORT');
    }
  );

  it('rejects invalid database ports', () => {
    expect(() => validateEnv({ ...validConfig, DB_PORT: '65536' })).toThrow(
      'DB_PORT'
    );
  });

  it('rejects invalid environments', () => {
    expect(() => validateEnv({ ...validConfig, NODE_ENV: 'invalid' })).toThrow(
      'NODE_ENV'
    );
  });

  it.each(['DB_NAME', 'DB_USER', 'DB_PASSWORD'] as const)(
    'rejects missing required variable %s',
    (key) => {
      const config: Record<string, unknown> = { ...validConfig };

      delete config[key];

      expect(() => validateEnv(config)).toThrow(key);
    }
  );

  it('rejects empty database passwords', () => {
    expect(() => validateEnv({ ...validConfig, DB_PASSWORD: '' })).toThrow(
      'DB_PASSWORD'
    );
  });

  it('preserves password values', () => {
    const password = 'test#password with spaces';

    const result = validateEnv({
      ...validConfig,
      DB_PASSWORD: password
    });

    expect(result.DB_PASSWORD).toBe(password);
  });

  it('does not expose passwords in validation errors', () => {
    expect(() =>
      validateEnv({
        ...validConfig,
        DB_PASSWORD: 'private-test-password',
        PORT: 'invalid'
      })
    ).toThrow(/^Variables de entorno invalidas: PORT$/);
  });

  it('does not modify the original configuration', () => {
    const config = { ...validConfig };

    validateEnv(config);

    expect(config).toEqual(validConfig);
  });

  it('accepts an isolated test database configuration', () => {
    const result = validateEnv({
      ...validConfig,
      NODE_ENV: 'test'
    });

    expect(result.DB_NAME).toBe('kinetik_test');
    expect(result.DB_USER).toBe('kinetik_test');
  });

  it.each([
    ['DB_NAME', 'kinetik'],
    ['DB_USER', 'kinetik_app'],
    ['DB_HOST', '192.0.2.1'],
    ['DB_PORT', '5433']
  ])('rejects unsafe test configuration for %s', (key, value) => {
    expect(() =>
      validateEnv({
        ...validConfig,
        NODE_ENV: 'test',
        [key]: value
      })
    ).toThrow('Invalid test database configuration');
  });

  it('prevents automated tests from using development mode', () => {
    expect(() =>
      validateEnv({
        ...validConfig,
        VITEST: 'true',
        NODE_ENV: 'development'
      })
    ).toThrow('Automated tests require NODE_ENV=test');
  });
});
