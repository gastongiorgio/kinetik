import {
  narrationResultSchema,
  type NarrationResult
} from '@kinetik/contracts';

import {
  ProductionNotFoundError,
  ProductionProjectArchivedError,
  ProductionProjectNotFoundError
} from '../../../productions/application/errors/production.errors.js';
import type { GetProductionUseCase } from '../../../productions/application/use-cases/get-production.use-case.js';
import type { GetProjectUseCase } from '../../../projects/application/use-cases/get-project.use-case.js';
import type { MediaAssetsService } from '../../../resources/application/media-assets.service.js';
import type { NarrationResultRepository } from '../../domain/narration-result.repository.js';
import { validateNarrationResult } from '../../domain/validate-narration-result.js';

export class RegisterNarrationResultUseCase {
  constructor(
    private readonly getProduction: Pick<GetProductionUseCase, 'execute'>,
    private readonly getProject: Pick<GetProjectUseCase, 'execute'>,
    private readonly resources: Pick<MediaAssetsService, 'getAsset'>,
    private readonly results: Pick<NarrationResultRepository, 'insert'>
  ) {}

  async requireActiveProduction(productionId: string) {
    const production = await this.getProduction.execute(productionId);
    if (!production) {
      throw new ProductionNotFoundError(productionId);
    }

    const { projectId } = production.toSnapshot();
    const project = await this.getProject.execute(projectId);
    if (!project) {
      throw new ProductionProjectNotFoundError(projectId);
    }
    if (project.toSnapshot().status === 'ARCHIVED') {
      throw new ProductionProjectArchivedError(projectId);
    }
    return production;
  }

  async execute(input: NarrationResult): Promise<void> {
    const result = narrationResultSchema.parse(input);
    const production = await this.requireActiveProduction(result.productionId);

    const audioAssetId =
      result.kind === 'SPEECH_SYNTHESIS'
        ? result.audioAssetId
        : result.output.transcription.input.audioAssetId;
    const asset = await this.resources.getAsset(audioAssetId);
    const validated = validateNarrationResult(result, production, asset);
    await this.results.insert(validated);
  }
}
