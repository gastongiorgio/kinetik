import {
  narrationOperationKindSchema,
  narrationOperationRequestSchema,
  narrationOperationSchema,
  narrationResultSchema,
  voiceProfileSchema,
  voiceUsePurposeSchema,
  type NarrationOperation,
  type NarrationOperationKind,
  type NarrationOperationRequestInput,
  type NarrationResult,
  type VoiceUsePurpose
} from '@kinetik/contracts';
import { z } from 'zod';
import { apiClient } from './client';

const voiceSchema = voiceProfileSchema.pick({
  id: true,
  version: true,
  name: true,
  gender: true,
  locale: true
});
const summarySchema = z.strictObject({
  id: z.uuid(),
  productionId: z.uuid(),
  kind: narrationOperationKindSchema,
  createdAt: z.iso.datetime(),
  audioAssetId: z.uuid(),
  assetFileId: z.uuid()
});
export type NarrationVoice = z.infer<typeof voiceSchema>;
export type NarrationResultSummary = z.infer<typeof summarySchema>;

function base(productionId: string) {
  return '/productions/' + z.uuid().parse(productionId) + '/narration';
}
function verifyId(actual: string, expected: string) {
  if (actual.toLowerCase() !== expected.toLowerCase())
    throw new Error('Unexpected narration identifier');
}

export async function getNarrationVoices(
  purpose: VoiceUsePurpose,
  signal?: AbortSignal
): Promise<NarrationVoice[]> {
  const params = { purpose: voiceUsePurposeSchema.parse(purpose) };
  const response = await apiClient.get<unknown>('/narration/voices', {
    params,
    signal
  });
  return voiceSchema.array().parse(response.data);
}

export async function startNarrationOperation(
  request: NarrationOperationRequestInput
): Promise<NarrationOperation> {
  const { productionId, kind, input, reuseResultId } =
    narrationOperationRequestSchema.parse(request);
  if (reuseResultId !== undefined)
    throw new Error('Narration result reuse is not supported yet');
  const response = await apiClient.post<unknown>(
    base(productionId) + '/operations',
    { kind, input }
  );
  const state = narrationOperationSchema.parse(response.data);
  verifyId(state.productionId, productionId);
  if (state.kind !== kind)
    throw new Error('Unexpected narration operation kind');
  return state;
}

function parseOperation(
  data: unknown,
  productionId: string,
  operationId: string
) {
  const state = narrationOperationSchema.parse(data);
  verifyId(state.productionId, productionId);
  verifyId(state.id, operationId);
  return state;
}

function operationPath(productionId: string, operationId: string) {
  return base(productionId) + '/operations/' + z.uuid().parse(operationId);
}

export async function getNarrationOperation(
  productionId: string,
  operationId: string,
  signal?: AbortSignal
): Promise<NarrationOperation> {
  const response = await apiClient.get<unknown>(
    operationPath(productionId, operationId),
    { signal }
  );
  return parseOperation(response.data, productionId, operationId);
}

// Interrumpir una consulta HTTP no cancela la generación en el servidor.
export async function cancelNarrationOperation(
  productionId: string,
  operationId: string
): Promise<NarrationOperation> {
  const response = await apiClient.post<unknown>(
    operationPath(productionId, operationId) + '/cancel'
  );
  return parseOperation(response.data, productionId, operationId);
}

export async function getNarrationResults(
  productionId: string,
  kind?: NarrationOperationKind,
  signal?: AbortSignal
): Promise<NarrationResultSummary[]> {
  const params =
    kind === undefined
      ? {}
      : { kind: narrationOperationKindSchema.parse(kind) };
  const response = await apiClient.get<unknown>(
    base(productionId) + '/results',
    { params, signal }
  );
  const rows = summarySchema.array().parse(response.data);
  for (const row of rows) {
    verifyId(row.productionId, productionId);
    if (kind !== undefined && row.kind !== kind)
      throw new Error('Unexpected narration result kind');
  }
  return rows;
}

export async function getNarrationResult(
  productionId: string,
  resultId: string,
  signal?: AbortSignal
): Promise<NarrationResult> {
  const response = await apiClient.get<unknown>(
    base(productionId) + '/results/' + z.uuid().parse(resultId),
    { signal }
  );
  const result = narrationResultSchema.parse(response.data);
  verifyId(result.productionId, productionId);
  verifyId(result.id, resultId);
  return result;
}
