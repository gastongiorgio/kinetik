import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';

import { TypeOrmModule } from '@nestjs/typeorm';
import type { TypeOrmModuleOptions } from '@nestjs/typeorm';

import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';

import { validateEnv } from './config/env.schema.js';

import type { EnvironmentVariables } from './config/env.schema.js';

import { createDatabaseOptions } from './database/database.options.js';

import { HealthModule } from './health/health.module.js';
import { DashboardModule } from './dashboard/dashboard.module.js';
import { NarrationModule } from './narration/narration.module.js';
import { NarrationResourcesModule } from './narration/narration-resources.module.js';
import { ProductionsModule } from './productions/productions.module.js';
import { ProjectsModule } from './projects/projects.module.js';
import { ResourcesModule } from './resources/resources.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
      ignoreEnvFile:
        process.env.NODE_ENV === 'test' || process.env.VITEST === 'true',
      validate: validateEnv
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (
        config: ConfigService<EnvironmentVariables, true>
      ): TypeOrmModuleOptions => ({
        ...createDatabaseOptions({
          DB_HOST: config.getOrThrow('DB_HOST', {
            infer: true
          }),
          DB_PORT: config.getOrThrow('DB_PORT', {
            infer: true
          }),
          DB_NAME: config.getOrThrow('DB_NAME', {
            infer: true
          }),
          DB_USER: config.getOrThrow('DB_USER', {
            infer: true
          }),
          DB_PASSWORD: config.getOrThrow('DB_PASSWORD', { infer: true })
        }),
        autoLoadEntities: true,
        retryAttempts: 1
      })
    }),
    HealthModule,
    DashboardModule,
    NarrationModule,
    NarrationResourcesModule,
    ProjectsModule,
    ProductionsModule,
    ResourcesModule
  ],
  controllers: [AppController],
  providers: [AppService]
})
export class AppModule {}
