import { randomUUID } from 'node:crypto';
import type { HeavyOperationSlot } from '../../productions/application/heavy-operation-slot.js';
import {
  narrationOperationRequestSchema,
  narrationOperationSchema,
  type NarrationOperation,
  type NarrationOperationRequestInput,
  type NarrationOperationRequest,
  type NarrationOperationError,
  type NarrationOperationStage,
  type NarrationResult
} from '@kinetik/contracts';
import { MediaAssetApplicationError } from '../../resources/application/errors/media-asset.errors.js';
import { NarrationResultIntegrityError } from '../domain/validate-narration-result.js';
import type { ResolveNarrationQueryUseCase } from './use-cases/resolve-narration-query.use-case.js';
import type { VerifyNarrationCandidateUseCase } from './use-cases/verify-narration-candidate.use-case.js';
import { SpeechSynthesisError } from './ports/speech-synthesizer.js';
import { TranscriptionError } from './ports/audio-transcriber.js';
import {
  NarrationRegistrationError,
  type GenerateNarrationUseCase
} from './use-cases/generate-narration.use-case.js';
import type { GenerateSubtitlesUseCase } from './use-cases/generate-subtitles.use-case.js';

export class NarrationBusyError extends Error {
  constructor() {
    super('NARRATION_BUSY');
  }
}

class NarrationReuseError extends Error {}

const messages: Record<NarrationOperationError['code'], string> = {
  ENGINE_UNAVAILABLE: 'El motor no está disponible.',
  VOICE_NOT_AUTHORIZED: 'La voz no está autorizada para este uso.',
  SOURCE_UNAVAILABLE: 'El audio o la referencia de voz no está disponible.',
  RESULT_INCOMPATIBLE: 'El resultado no es compatible con la solicitud.',
  NO_SPEECH: 'No se detectó voz en el audio.',
  TIMEOUT: 'Se agotó el tiempo de procesamiento.',
  ENGINE_FAILED: 'El motor no pudo completar la operación.',
  STORAGE_FAILED: 'No se pudo guardar el resultado.',
  INTERNAL_ERROR: 'No se pudo completar la operación.'
};

function failure(
  error: unknown,
  reuseRequested: boolean
): NarrationOperationError {
  let code: NarrationOperationError['code'] = 'INTERNAL_ERROR';
  if (
    error instanceof SpeechSynthesisError ||
    error instanceof TranscriptionError
  ) {
    code = error.code;
  } else if (error instanceof NarrationRegistrationError) {
    code = 'STORAGE_FAILED';
  } else if (reuseRequested) {
    if (error instanceof NarrationReuseError) {
      code = 'RESULT_INCOMPATIBLE';
    } else if (error instanceof NarrationResultIntegrityError) {
      code =
        error.code === 'AUDIO_UNAVAILABLE'
          ? 'SOURCE_UNAVAILABLE'
          : 'RESULT_INCOMPATIBLE';
    } else if (
      error instanceof MediaAssetApplicationError &&
      error.code === 'ASSET_NOT_FOUND'
    ) {
      code = 'SOURCE_UNAVAILABLE';
    }
  }
  return {
    code,
    message: messages[code],
    retryable: code === 'TIMEOUT' || code === 'ENGINE_FAILED'
  };
}

type Active = { id: string; controller: AbortController };
const historyLimit = 100;

export class NarrationOperations {
  private readonly states = new Map<string, NarrationOperation>();
  private active?: Active;
  constructor(
    private readonly speech: Pick<GenerateNarrationUseCase, 'execute'>,
    private readonly subtitles: Pick<GenerateSubtitlesUseCase, 'execute'>,
    private readonly resolveQuery: Pick<
      ResolveNarrationQueryUseCase,
      'execute'
    >,
    private readonly verifyCandidate: Pick<
      VerifyNarrationCandidateUseCase,
      'execute'
    >,
    private readonly slot: HeavyOperationSlot
  ) {}

  start(input: NarrationOperationRequestInput): NarrationOperation {
    const request = narrationOperationRequestSchema.parse(input);
    if (this.active) throw new NarrationBusyError();
    const id = randomUUID();
    if (!this.slot.acquire(id)) throw new NarrationBusyError();
    const state = {
      id,
      productionId: request.productionId,
      kind: request.kind,
      createdAt: new Date().toISOString(),
      status: 'PENDING' as const
    };
    const active = { id, controller: new AbortController() };
    this.active = active;
    this.states.set(id, state);
    if (this.states.size > historyLimit)
      this.states.delete(this.states.keys().next().value!);
    queueMicrotask(() => {
      if (this.active === active) void this.run(active, request);
    });
    return structuredClone(state);
  }

  get(productionId: string, id: string): NarrationOperation | null {
    const state = this.states.get(id.toLowerCase());
    return state?.productionId.toLowerCase() === productionId.toLowerCase()
      ? structuredClone(state)
      : null;
  }

  cancel(productionId: string, id: string): NarrationOperation | null {
    const state = this.get(productionId, id);
    const active = this.active;
    if (!state || !active || active.id !== state.id) return state;
    if (state.status === 'PENDING') {
      this.states.set(state.id, {
        ...state,
        status: 'CANCELLED',
        startedAt: null,
        finishedAt: this.timestamp(state.createdAt)
      });
      this.active = undefined;
      this.slot.release(active.id);
    } else if (state.status === 'RUNNING' && state.stage !== 'FINALIZING') {
      const { id, productionId, kind, createdAt, startedAt } = state;
      this.states.set(id, {
        id,
        productionId,
        kind,
        createdAt,
        startedAt,
        status: 'CANCELLING'
      });
      active.controller.abort();
    }
    return this.get(productionId, id);
  }

  private timestamp(minimum: string) {
    return new Date(Math.max(Date.now(), Date.parse(minimum))).toISOString();
  }

  private async reuse(
    request: NarrationOperationRequest,
    resultId: string,
    signal: AbortSignal
  ): Promise<NarrationResult> {
    signal.throwIfAborted();
    const query = await this.resolveQuery.execute(request, signal);
    signal.throwIfAborted();
    if (
      query.kind !== request.kind ||
      query.productionId.toLowerCase() !== request.productionId.toLowerCase()
    )
      throw new NarrationReuseError('RESULT_INCOMPATIBLE');
    const result = await this.verifyCandidate.execute(
      { ...query, resultId },
      signal
    );
    signal.throwIfAborted();
    if (
      !result ||
      result.id.toLowerCase() !== resultId.toLowerCase() ||
      result.kind !== query.kind ||
      result.productionId.toLowerCase() !== query.productionId.toLowerCase() ||
      result.compatibilityKey !== query.compatibilityKey
    )
      throw new NarrationReuseError('RESULT_INCOMPATIBLE');
    return result;
  }

  private async run(active: Active, request: NarrationOperationRequest) {
    const { id, controller } = active;
    const { signal } = controller;
    const { productionId, kind, createdAt } = this.states.get(id)!;
    const startedAt = this.timestamp(createdAt);
    const base = { id, productionId, kind, createdAt, startedAt };
    const reuseResultId = request.reuseResultId;
    const report = (stage: NarrationOperationStage) => {
      if (this.active === active && !signal.aborted)
        this.states.set(
          id,
          narrationOperationSchema.parse({ ...base, status: 'RUNNING', stage })
        );
    };
    try {
      report('PREPARING');
      const result =
        reuseResultId !== undefined
          ? await this.reuse(request, reuseResultId, signal)
          : request.kind === 'SPEECH_SYNTHESIS'
            ? await this.speech.execute(request, signal, report)
            : await this.subtitles.execute(request, signal, report);
      if (reuseResultId !== undefined) signal.throwIfAborted();
      if (
        result.kind !== kind ||
        result.productionId.toLowerCase() !== productionId.toLowerCase()
      )
        throw new Error('Unexpected narration result');
      this.states.set(
        id,
        narrationOperationSchema.parse({
          ...base,
          status: 'SUCCEEDED',
          finishedAt: this.timestamp(startedAt),
          resultId: result.id,
          reused: reuseResultId !== undefined
        })
      );
    } catch (error) {
      const finishedAt = this.timestamp(startedAt);
      const cancelled =
        signal.aborted &&
        (error === signal.reason ||
          (error instanceof Error && error.name === 'AbortError'));
      this.states.set(
        id,
        cancelled
          ? { ...base, status: 'CANCELLED', finishedAt }
          : {
              ...base,
              status: 'FAILED',
              finishedAt,
              error: failure(error, reuseResultId !== undefined)
            }
      );
    } finally {
      this.active = undefined;
      this.slot.release(active.id);
    }
  }
}
