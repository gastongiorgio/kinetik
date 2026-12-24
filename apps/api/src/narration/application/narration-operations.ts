import { randomUUID } from 'node:crypto';
import {
  narrationOperationRequestSchema,
  narrationOperationSchema,
  type NarrationOperation,
  type NarrationOperationRequestInput,
  type NarrationOperationRequest,
  type NarrationOperationError,
  type NarrationOperationStage
} from '@kinetik/contracts';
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

function failure(error: unknown): NarrationOperationError {
  const code =
    error instanceof SpeechSynthesisError || error instanceof TranscriptionError
      ? error.code
      : error instanceof NarrationRegistrationError
        ? 'STORAGE_FAILED'
        : 'INTERNAL_ERROR';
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
    private readonly subtitles: Pick<GenerateSubtitlesUseCase, 'execute'>
  ) {}

  start(input: NarrationOperationRequestInput): NarrationOperation {
    const request = narrationOperationRequestSchema.parse(input);
    if (request.reuseResultId !== undefined)
      throw new Error('RESULT_INCOMPATIBLE');
    if (this.active) throw new NarrationBusyError();
    const id = randomUUID();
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

  private async run(active: Active, request: NarrationOperationRequest) {
    const { id, controller } = active;
    const { signal } = controller;
    const { productionId, kind, createdAt } = this.states.get(id)!;
    const startedAt = this.timestamp(createdAt);
    const base = { id, productionId, kind, createdAt, startedAt };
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
        request.kind === 'SPEECH_SYNTHESIS'
          ? await this.speech.execute(request, signal, report)
          : await this.subtitles.execute(request, signal, report);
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
          reused: false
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
          : { ...base, status: 'FAILED', finishedAt, error: failure(error) }
      );
    } finally {
      this.active = undefined;
    }
  }
}
