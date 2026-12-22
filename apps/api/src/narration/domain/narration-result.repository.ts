import type {
  NarrationOperationKind,
  NarrationResult
} from '@kinetik/contracts';

export interface NarrationResultQuery {
  productionId: string;
  kind: NarrationOperationKind;
  compatibilityKey: string;
}

export interface NarrationResultRepository {
  insert(result: NarrationResult): Promise<void>;

  findById(id: string): Promise<NarrationResult | null>;

  findByProduction(
    productionId: string,
    kind?: NarrationOperationKind
  ): Promise<NarrationResult[]>;

  findCompatibleCandidates(
    query: NarrationResultQuery
  ): Promise<NarrationResult[]>;

  findByAudioAssetId(audioAssetId: string): Promise<NarrationResult[]>;
}
