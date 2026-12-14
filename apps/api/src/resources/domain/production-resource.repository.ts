export interface ProductionResourceRepository {
  findAssetIds(productionId: string): Promise<string[]>;

  addMany(
    productionId: string,
    assetIds: readonly string[],
    addedAt: Date
  ): Promise<void>;

  remove(productionId: string, assetId: string): Promise<void>;
}
