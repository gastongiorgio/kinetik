import type { InspectedMediaFile } from '../../domain/media-asset.js';

import type { StagedMediaFile } from './media-file-storage.js';

export type MediaInspectionErrorCode =
  | 'INVALID_DESCRIPTOR'
  | 'INVALID_MEDIA'
  | 'UNSUPPORTED_MEDIA'
  | 'FILE_CHANGED'
  | 'MEDIA_TOOL_UNAVAILABLE'
  | 'PROBE_LIMIT';

export class MediaInspectionError extends Error {
  constructor(
    public readonly code: MediaInspectionErrorCode,
    message: string,
    options?: ErrorOptions
  ) {
    super(message, options);

    this.name = 'MediaInspectionError';
  }
}

export interface MediaFileInspector {
  inspect(
    stagedFile: StagedMediaFile,
    originalFileName: string
  ): Promise<InspectedMediaFile>;
}
