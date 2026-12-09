export type MediaAssetApplicationErrorCode =
  | 'ASSET_NOT_FOUND'
  | 'PROJECT_NOT_FOUND'
  | 'PROJECT_ARCHIVED'
  | 'PRODUCTION_NOT_FOUND'
  | 'PRODUCTION_PROJECT_MISMATCH'
  | 'DELETION_CONFIRMATION_REQUIRED'
  | 'ASSET_STATE_CONFLICT';

export class MediaAssetApplicationError extends Error {
  constructor(
    public readonly code: MediaAssetApplicationErrorCode,
    message: string
  ) {
    super(message);

    this.name = 'MediaAssetApplicationError';
  }
}
