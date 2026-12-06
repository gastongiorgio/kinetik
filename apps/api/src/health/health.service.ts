import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import type { DataSource } from 'typeorm';

export type HealthStatus =
  | {
      status: 'ok';
      database: 'up';
    }
  | {
      status: 'error';
      database: 'down';
    };

@Injectable()
export class HealthService {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource
  ) {}

  async check(): Promise<HealthStatus> {
    if (!this.dataSource.isInitialized) {
      return {
        status: 'error',
        database: 'down'
      };
    }

    try {
      await this.dataSource.query('SELECT 1');

      return {
        status: 'ok',
        database: 'up'
      };
    } catch {
      return {
        status: 'error',
        database: 'down'
      };
    }
  }
}
