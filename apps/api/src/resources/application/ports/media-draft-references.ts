export interface MediaDraftReference {
  productionId: string;
  projectId: string;
  productionName: string;
  revision: number;
}

export interface MediaDraftReferences {
  findByFileId(fileId: string): Promise<MediaDraftReference[]>;
}

export interface MediaAssetDeletionImpact {
  assetId: string;
  fileId: string;
  drafts: MediaDraftReference[];
  confirmationToken: string;
}
