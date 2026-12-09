import type { MediaDraftReference } from '@kinetik/contracts';

export type {
  MediaDraftReference,
  MediaAssetDeletionImpact
} from '@kinetik/contracts';

export interface MediaDraftReferences {
  findByFileId(fileId: string): Promise<MediaDraftReference[]>;
}
