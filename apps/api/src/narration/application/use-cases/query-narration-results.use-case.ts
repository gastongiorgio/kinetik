import type { NarrationOperationKind } from '@kinetik/contracts';
import type { GetProductionUseCase } from '../../../productions/application/use-cases/get-production.use-case.js';
import type { NarrationResultRepository } from '../../domain/narration-result.repository.js';

export class QueryNarrationResultsUseCase {
  constructor(
    private readonly production: Pick<GetProductionUseCase, 'execute'>,
    private readonly results: Pick<
      NarrationResultRepository,
      'findById' | 'findByProduction'
    >
  ) {}

  async list(productionId: string, kind?: NarrationOperationKind) {
    const production = await this.production.execute(productionId);
    if (!production) return null;
    const rows = await this.results.findByProduction(production.id, kind);
    return rows.map((result) => {
      const { id, productionId, kind, createdAt } = result;
      const { audioAssetId, assetFileId } =
        result.kind === 'SPEECH_SYNTHESIS'
          ? result
          : {
              audioAssetId: result.output.transcription.input.audioAssetId,
              assetFileId: result.output.transcription.source.assetFileId
            };
      return { id, productionId, kind, createdAt, audioAssetId, assetFileId };
    });
  }

  async find(productionId: string, resultId: string) {
    const result = await this.results.findById(resultId);
    if (
      !result ||
      result.productionId.toLowerCase() !== productionId.toLowerCase()
    )
      return null;
    return result;
  }
}
