import type { Readable } from 'node:stream';

export interface StagedMediaFile {
  id: string;
  sizeBytes: number;
  checksum: string;
}

export type MediaStorageErrorCode =
  | 'INVALID_ROOT'
  | 'INVALID_KEY'
  | 'INVALID_LIMIT'
  | 'UNSAFE_PATH'
  | 'FILE_TOO_LARGE'
  | 'EMPTY_FILE'
  | 'NOT_FOUND';

export class MediaStorageError extends Error {
  constructor(
    public readonly code: MediaStorageErrorCode,
    message: string
  ) {
    super(message);

    this.name = 'MediaStorageError';
  }
}

export interface MediaFileStorage {
  stage(source: Readable, maxBytes: number): Promise<StagedMediaFile>;

  publish(stagedId: string, storageKey: string): Promise<void>;

  discard(stagedId: string): Promise<void>;

  remove(storageKey: string): Promise<void>;
}
