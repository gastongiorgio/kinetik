import { createHash, randomUUID } from 'node:crypto';

import { link, lstat, mkdir, open, realpath, unlink } from 'node:fs/promises';

import { isAbsolute, join, parse, resolve } from 'node:path';

import { Transform, type Readable } from 'node:stream';

import { pipeline } from 'node:stream/promises';

import {
  MediaStorageError,
  type MediaFileStorage,
  type StagedMediaFile
} from '../../application/ports/media-file-storage.js';

const UUID_PATTERN =
  '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';

const stagedIdPattern = new RegExp(`^${UUID_PATTERN}$`);

const storageKeyPattern = new RegExp(
  `^(?:library/${UUID_PATTERN}|productions/${UUID_PATTERN}/(?:resources/${UUID_PATTERN}|renders/${UUID_PATTERN}/(?:result\\.mp4|manifest\\.json)))$`
);

function hasErrorCode(error: unknown, code: string): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === code
  );
}

export class LocalMediaFileStorage implements MediaFileStorage {
  private readonly rootDirectory: string;

  constructor(rootDirectory: string) {
    if (!isAbsolute(rootDirectory)) {
      throw new MediaStorageError(
        'INVALID_ROOT',
        'The storage root must be an absolute path'
      );
    }

    const normalizedRoot = resolve(rootDirectory);

    if (normalizedRoot === parse(normalizedRoot).root) {
      throw new MediaStorageError(
        'INVALID_ROOT',
        'The storage root must not be a filesystem root'
      );
    }

    this.rootDirectory = normalizedRoot;
  }

  async stage(source: Readable, maxBytes: number): Promise<StagedMediaFile> {
    if (!Number.isSafeInteger(maxBytes) || maxBytes <= 0) {
      throw new MediaStorageError(
        'INVALID_LIMIT',
        'The file size limit must be a positive safe integer'
      );
    }

    const id = randomUUID();

    const path = await this.resolveWritablePath(this.stagedSegments(id));

    const hash = createHash('sha256');

    let sizeBytes = 0;

    const counter = new Transform({
      transform(chunk: Buffer, _encoding, callback) {
        if (chunk.length > maxBytes - sizeBytes) {
          callback(
            new MediaStorageError(
              'FILE_TOO_LARGE',
              'The file exceeds the configured size limit'
            )
          );

          return;
        }

        sizeBytes += chunk.length;

        hash.update(chunk);

        callback(null, chunk);
      }
    });

    const handle = await open(path, 'wx', 0o600);

    try {
      await pipeline(source, counter, handle.createWriteStream());

      await handle.close();

      if (sizeBytes === 0) {
        throw new MediaStorageError(
          'EMPTY_FILE',
          'Empty media files are not supported'
        );
      }

      return {
        id,
        sizeBytes,
        checksum: hash.digest('hex')
      };
    } catch (error) {
      try {
        await handle.close();
        await this.unlinkIfPresent(path);
      } catch (cleanupError) {
        throw new AggregateError(
          [error, cleanupError],
          'Media staging failed and the temporary file could not be cleaned up',
          { cause: cleanupError }
        );
      }

      throw error;
    }
  }

  async publish(stagedId: string, storageKey: string): Promise<void> {
    const segments = this.managedSegments(storageKey);

    const sourcePath = await this.getStagedPath(stagedId);

    const destinationPath = await this.resolveWritablePath(segments);

    await link(sourcePath, destinationPath);
  }

  async discard(stagedId: string): Promise<void> {
    await this.removeFile(this.stagedSegments(stagedId));
  }

  async remove(storageKey: string): Promise<void> {
    await this.removeFile(this.managedSegments(storageKey));
  }

  async getStagedPath(stagedId: string): Promise<string> {
    return this.requireFile(this.stagedSegments(stagedId));
  }

  async getManagedPath(storageKey: string): Promise<string> {
    return this.requireFile(this.managedSegments(storageKey));
  }

  private stagedSegments(id: string): string[] {
    if (stagedIdPattern.exec(id)?.[0] !== id) {
      throw new MediaStorageError(
        'INVALID_KEY',
        'Invalid staged media identifier'
      );
    }

    return ['temporary', 'uploads', id];
  }

  private managedSegments(storageKey: string): string[] {
    if (storageKeyPattern.exec(storageKey)?.[0] !== storageKey) {
      throw new MediaStorageError(
        'INVALID_KEY',
        'Invalid managed media storage key'
      );
    }

    return storageKey.split('/');
  }

  private async prepareRoot(): Promise<string> {
    await mkdir(this.rootDirectory, {
      recursive: true,
      mode: 0o700
    });

    const information = await lstat(this.rootDirectory);

    if (information.isSymbolicLink() || !information.isDirectory()) {
      throw new MediaStorageError(
        'UNSAFE_PATH',
        'The storage root must be a regular directory'
      );
    }

    return realpath(this.rootDirectory);
  }

  private async resolvePath(
    segments: string[],
    createParents: boolean
  ): Promise<string | null> {
    let directory = await this.prepareRoot();

    for (const segment of segments.slice(0, -1)) {
      directory = join(directory, segment);

      if (createParents) {
        try {
          await mkdir(directory, {
            mode: 0o700
          });
        } catch (error) {
          if (!hasErrorCode(error, 'EEXIST')) {
            throw error;
          }
        }
      }

      const information = await this.statIfPresent(directory);

      if (!information) {
        return null;
      }

      if (information.isSymbolicLink() || !information.isDirectory()) {
        throw new MediaStorageError(
          'UNSAFE_PATH',
          'A storage directory is not a regular directory'
        );
      }
    }

    const fileName = segments.at(-1);

    if (!fileName) {
      throw new MediaStorageError(
        'INVALID_KEY',
        'The storage key does not identify a file'
      );
    }

    return join(directory, fileName);
  }

  private async resolveWritablePath(segments: string[]): Promise<string> {
    const path = await this.resolvePath(segments, true);

    if (!path) {
      throw new MediaStorageError(
        'UNSAFE_PATH',
        'The storage directory is not available'
      );
    }

    return path;
  }

  private async requireFile(segments: string[]): Promise<string> {
    const path = await this.resolvePath(segments, false);

    const information = path ? await this.statIfPresent(path) : null;

    if (!path || !information) {
      throw new MediaStorageError(
        'NOT_FOUND',
        'The managed media file does not exist'
      );
    }

    if (information.isSymbolicLink() || !information.isFile()) {
      throw new MediaStorageError(
        'UNSAFE_PATH',
        'The managed media path is not a regular file'
      );
    }

    return path;
  }

  private async removeFile(segments: string[]): Promise<void> {
    const path = await this.resolvePath(segments, false);

    if (!path) {
      return;
    }

    const information = await this.statIfPresent(path);

    if (!information) {
      return;
    }

    if (information.isSymbolicLink() || !information.isFile()) {
      throw new MediaStorageError(
        'UNSAFE_PATH',
        'The managed media path is not a regular file'
      );
    }

    await this.unlinkIfPresent(path);
  }

  private async statIfPresent(path: string) {
    try {
      return await lstat(path);
    } catch (error) {
      if (hasErrorCode(error, 'ENOENT')) {
        return null;
      }

      throw error;
    }
  }

  private async unlinkIfPresent(path: string): Promise<void> {
    try {
      await unlink(path);
    } catch (error) {
      if (!hasErrorCode(error, 'ENOENT')) {
        throw error;
      }
    }
  }
}
