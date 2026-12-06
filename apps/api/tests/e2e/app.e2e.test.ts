import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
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

  afterEach(async () => {
    await app.close();
  });
});
