import { Test } from '@nestjs/testing';
import type { TestingModule } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';
import { vi } from 'vitest';
import { HealthService } from '../../../src/health/health.service.js';

describe('HealthService', () => {
  let module: TestingModule;
  let healthService: HealthService;

  const dataSource = {
    isInitialized: true,
    query: vi.fn()
  };

  beforeEach(async () => {
    dataSource.isInitialized = true;
    dataSource.query.mockReset();
    dataSource.query.mockResolvedValue([{ '?column?': 1 }]);

    module = await Test.createTestingModule({
      providers: [
        HealthService,
        {
          provide: getDataSourceToken(),
          useValue: dataSource
        }
      ]
    }).compile();

    healthService = module.get(HealthService);
  });

  afterEach(async () => {
    await module?.close();
  });

  it('reports a healthy database when the query succeeds', async () => {
    await expect(healthService.check()).resolves.toEqual({
      status: 'ok',
      database: 'up'
    });

    expect(dataSource.query).toHaveBeenCalledExactlyOnceWith('SELECT 1');
  });

  it('reports an unavailable database when the data source is not initialized', async () => {
    dataSource.isInitialized = false;

    await expect(healthService.check()).resolves.toEqual({
      status: 'error',
      database: 'down'
    });

    expect(dataSource.query).not.toHaveBeenCalled();
  });

  it('reports an unavailable database when the query fails', async () => {
    dataSource.query.mockRejectedValue(new Error('Database connection failed'));

    await expect(healthService.check()).resolves.toEqual({
      status: 'error',
      database: 'down'
    });

    expect(dataSource.query).toHaveBeenCalledExactlyOnceWith('SELECT 1');
  });
});
