import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module.js';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule]
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('/ (GET)', () => {
    return request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Hello World!');
  });

  it('loads validated test configuration', () => {
    const configService = app.get(ConfigService);

    expect(configService.getOrThrow<number>('PORT')).toBe(3000);
    expect(configService.getOrThrow<number>('DB_PORT')).toBe(5432);
    expect(configService.getOrThrow<string>('DB_NAME')).toBe('kinetik_test');
  });

  it('connects to the isolated PostgreSQL test database', async () => {
    const dataSource = app.get(DataSource);

    expect(dataSource.isInitialized).toBe(true);

    const result = await dataSource.query(
      'SELECT current_database() AS database, current_user AS username'
    );

    expect(result).toEqual([
      {
        database: 'kinetik_test',
        username: 'kinetik_test'
      }
    ]);
  });

  it('disables automatic database schema modifications', () => {
    const dataSource = app.get(DataSource);

    expect(dataSource.options.synchronize).toBe(false);
    expect(dataSource.options.dropSchema).toBe(false);
    expect(dataSource.options.migrationsRun).toBe(false);
  });

  afterEach(async () => {
    await app?.close();
  });
});
