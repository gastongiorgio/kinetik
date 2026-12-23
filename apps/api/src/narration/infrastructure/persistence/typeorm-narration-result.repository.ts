import {
  narrationResultSchema,
  type NarrationOperationKind,
  type NarrationResult
} from '@kinetik/contracts';
import type { FindOptionsWhere, Repository } from 'typeorm';
import type {
  NarrationResultQuery,
  NarrationResultRepository
} from '../../domain/narration-result.repository.js';
import {
  NARRATION_RESULT_SCHEMA_VERSION,
  type NarrationResultRecord
} from './narration-result.entity.js';

function audioIds(result: NarrationResult) {
  if (result.kind === 'SPEECH_SYNTHESIS') {
    return {
      audioAssetId: result.audioAssetId,
      assetFileId: result.assetFileId
    };
  }
  const { input, source } = result.output.transcription;
  return { audioAssetId: input.audioAssetId, assetFileId: source.assetFileId };
}

function fromRecord(row: NarrationResultRecord): NarrationResult {
  if (row.schemaVersion !== NARRATION_RESULT_SCHEMA_VERSION) {
    throw new Error('Unsupported narration result schema version');
  }
  const {
    id,
    productionId,
    kind,
    compatibilityKey,
    output,
    createdAt,
    audioAssetId,
    assetFileId
  } = row;
  const result = narrationResultSchema.parse({
    id,
    productionId,
    kind,
    compatibilityKey,
    output,
    createdAt: createdAt.toISOString(),
    ...(kind === 'SPEECH_SYNTHESIS' ? { audioAssetId, assetFileId } : {})
  });
  if (kind === 'SUBTITLE_GENERATION') {
    const ids = audioIds(result);
    if (
      ids.audioAssetId.toLowerCase() !== audioAssetId.toLowerCase() ||
      ids.assetFileId.toLowerCase() !== assetFileId.toLowerCase()
    ) {
      throw new Error('Inconsistent subtitle audio references');
    }
  }
  return result;
}

export class TypeOrmNarrationResultRepository implements NarrationResultRepository {
  constructor(
    private readonly repository: Pick<
      Repository<NarrationResultRecord>,
      'insert' | 'findOneBy' | 'find'
    >
  ) {}

  async insert(result: NarrationResult): Promise<void> {
    const parsed = narrationResultSchema.parse(result);
    await this.repository.insert({
      id: parsed.id,
      productionId: parsed.productionId,
      kind: parsed.kind,
      ...audioIds(parsed),
      compatibilityKey: parsed.compatibilityKey.toLowerCase(),
      schemaVersion: NARRATION_RESULT_SCHEMA_VERSION,
      output: parsed.output,
      createdAt: new Date(parsed.createdAt)
    });
  }

  async findById(id: string) {
    const row = await this.repository.findOneBy({ id });
    return row ? fromRecord(row) : null;
  }

  findByProduction(productionId: string, kind?: NarrationOperationKind) {
    return this.list(
      kind === undefined ? { productionId } : { productionId, kind }
    );
  }

  findCompatibleCandidates({
    productionId,
    kind,
    compatibilityKey
  }: NarrationResultQuery) {
    return this.list({
      productionId,
      kind,
      compatibilityKey: compatibilityKey.toLowerCase()
    });
  }

  findByAudioAssetId(audioAssetId: string) {
    return this.list({ audioAssetId });
  }

  private async list(where: FindOptionsWhere<NarrationResultRecord>) {
    const rows = await this.repository.find({
      where,
      order: { createdAt: 'DESC', id: 'DESC' }
    });
    return rows.map(fromRecord);
  }
}
