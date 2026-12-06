import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { validateEnv } from './config/env.schema.js';
import type { EnvironmentVariables } from './config/env.schema.js';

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
        type: 'postgres',
        host: config.getOrThrow('DB_HOST', { infer: true }),
        port: config.getOrThrow('DB_PORT', { infer: true }),
        database: config.getOrThrow('DB_NAME', { infer: true }),
        username: config.getOrThrow('DB_USER', { infer: true }),
        password: config.getOrThrow('DB_PASSWORD', { infer: true }),
        autoLoadEntities: true,
        synchronize: false,
        dropSchema: false,
        migrationsRun: false,
        installExtensions: false,
        logging: false,
        retryAttempts: 1,
        connectTimeoutMS: 5000
      })
    })
  ],
  controllers: [AppController],
  providers: [AppService]
})
export class AppModule {}
