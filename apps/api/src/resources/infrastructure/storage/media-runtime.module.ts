import { mkdtempSync } from 'node:fs';

import { rm } from 'node:fs/promises';

import { homedir, tmpdir } from 'node:os';

import { join } from 'node:path';

import { Module, type OnModuleDestroy } from '@nestjs/common';

import { ConfigModule, ConfigService } from '@nestjs/config';

import type { EnvironmentVariables } from '../../../config/env.schema.js';

import { LocalMediaFileStorage } from './local-media-file-storage.js';

export class MediaRuntime implements OnModuleDestroy {
  readonly workingDirectory: string;
  readonly uploadDirectory: string;
  readonly storageRoot: string;

  constructor(
    environment: EnvironmentVariables['NODE_ENV'],
    configuredRoot: string | undefined,
    readonly maxImportBytes: number
  ) {
    this.workingDirectory = mkdtempSync(join(tmpdir(), 'kinetik-http-media-'));

    this.uploadDirectory = join(this.workingDirectory, 'uploads');

    this.storageRoot =
      environment === 'test'
        ? join(this.workingDirectory, 'data')
        : (configuredRoot ?? join(homedir(), 'kinetik-data'));
  }

  async onModuleDestroy(): Promise<void> {
    await rm(this.workingDirectory, {
      recursive: true,
      force: true,
      maxRetries: 3,
      retryDelay: 100
    });
  }
}

@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: MediaRuntime,
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvironmentVariables, true>) =>
        new MediaRuntime(
          config.getOrThrow('NODE_ENV', {
            infer: true
          }),
          config.get('MEDIA_STORAGE_ROOT', {
            infer: true
          }),
          config.getOrThrow('MEDIA_MAX_IMPORT_BYTES', { infer: true })
        )
    },
    {
      provide: LocalMediaFileStorage,
      inject: [MediaRuntime],
      useFactory: (runtime: MediaRuntime) =>
        new LocalMediaFileStorage(runtime.storageRoot)
    }
  ],
  exports: [MediaRuntime, LocalMediaFileStorage]
})
export class MediaRuntimeModule {}
