import type {
  AssetFileAvailability,
  MediaAssetQuery
} from '@kinetik/contracts';

import type { MediaAsset } from './media-asset.js';

export interface MediaAssetRepository {
  insert(asset: MediaAsset): Promise<void>;

  findById(id: string): Promise<MediaAsset | null>;

  findByFileId(fileId: string): Promise<MediaAsset | null>;

  findAvailable(query: MediaAssetQuery): Promise<MediaAsset[]>;

  findPendingDeletions(): Promise<MediaAsset[]>;

  updateAvailability(
    asset: MediaAsset,
    expectedAvailability: AssetFileAvailability
  ): Promise<boolean>;
}
