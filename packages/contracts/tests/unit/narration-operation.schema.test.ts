import { describe, expect, it } from 'vitest';

import {
  narrationOperationRequestSchema,
  narrationOperationSchema,
  narrationResultSchema
} from '../../src/index.js';

const productionId = '550e8400-e29b-41d4-a716-446655440000';
const operationId = '550e8400-e29b-41d4-a716-446655440001';
const resultId = '550e8400-e29b-41d4-a716-446655440002';
const audioAssetId = '550e8400-e29b-41d4-a716-446655440003';
const assetFileId = '550e8400-e29b-41d4-a716-446655440004';
const referenceId = '550e8400-e29b-41d4-a716-446655440005';

const createdAt = '2026-12-21T14:00:00.000Z';
const startedAt = '2026-12-21T14:00:01.000Z';
const finishedAt = '2026-12-21T14:00:10.000Z';

const speechInput = {
  voiceProfile: { id: 'sample-voice', version: 1 },
  text: 'Organizá tus gastos.',
  purpose: 'PRIVATE_EVALUATION'
};

const speechRequest = {
  productionId,
  kind: 'SPEECH_SYNTHESIS',
  input: speechInput
};

const subtitleRequest = {
  productionId,
  kind: 'SUBTITLE_GENERATION',
  input: { audioAssetId }
};

const speechOutput = {
  input: speechInput,
  reference: {
    id: referenceId,
    checksum: 'a'.repeat(64)
  },
  provenance: {
    type: 'SYNTHETIC',
    provider: 'Example',
    source: 'Example synthetic reference',
    privateEvaluationAllowed: true,
    commercialUseStatus: 'PENDING_VERIFICATION'
  },
  engine: {
    id: 'qwen3-tts',
    version: 'example-version',
    model: 'example/model',
    modelRevision: 'example-revision',
    parameters: { seed: 42 }
  },
  audio: {
    checksum: 'b'.repeat(64),
    sizeBytes: 48044,
    metadata: {
      mediaType: 'AUDIO',
      format: 'WAV',
      durationMs: 1000,
      audioCodec: 'pcm_s16le',
      sampleRate: 24000,
      channels: 1
    }
  }
};

const subtitleOutput = {
  transcription: {
    input: {
      audioAssetId,
      language: 'es',
      method: 'DTW'
    },
    source: {
      assetFileId,
      checksum: 'b'.repeat(64),
      durationMs: 1000
    },
    engine: {
      id: 'whisper.cpp',
      version: 'example-version',
      model: 'small',
      modelChecksum: 'c'.repeat(64),
      parameters: { threads: 8 }
    },
    text: 'Ahorrá hoy.',
    words: [
      { text: 'Ahorrá', startMs: 0, endMs: 500 },
      { text: 'hoy.', startMs: 500, endMs: 900 }
    ],
    warnings: []
  },
  algorithmVersion: '1',
  groups: [
    {
      text: 'Ahorrá hoy.',
      startMs: 0,
      endMs: 900,
      startWordIndex: 0,
      endWordIndexExclusive: 2
    }
  ]
};

const baseOperation = {
  id: operationId,
  productionId,
  kind: 'SPEECH_SYNTHESIS',
  createdAt
};

const pending = {
  ...baseOperation,
  status: 'PENDING'
};

const running = {
  ...baseOperation,
  status: 'RUNNING',
  startedAt,
  stage: 'SYNTHESIZING'
};

const cancelling = {
  ...baseOperation,
  status: 'CANCELLING',
  startedAt
};

const succeeded = {
  ...baseOperation,
  status: 'SUCCEEDED',
  startedAt,
  finishedAt,
  resultId,
  reused: false
};

const failed = {
  ...baseOperation,
  status: 'FAILED',
  startedAt,
  finishedAt,
  error: {
    code: 'ENGINE_FAILED',
    message: 'Generation failed.',
    retryable: true
  }
};

const cancelled = {
  ...baseOperation,
  status: 'CANCELLED',
  startedAt,
  finishedAt
};

const baseResult = {
  id: resultId,
  productionId,
  createdAt: finishedAt,
  compatibilityKey: 'd'.repeat(64)
};

const speechResult = {
  ...baseResult,
  kind: 'SPEECH_SYNTHESIS',
  audioAssetId,
  assetFileId,
  output: speechOutput
};

const subtitleResult = {
  ...baseResult,
  kind: 'SUBTITLE_GENERATION',
  output: subtitleOutput
};

describe('narration operation requests', () => {
  it('accepts an independent synthesis request', () => {
    expect(narrationOperationRequestSchema.parse(speechRequest)).toEqual(
      speechRequest
    );
  });

  it('applies transcription defaults without synthesizing audio', () => {
    expect(narrationOperationRequestSchema.parse(subtitleRequest)).toEqual({
      ...subtitleRequest,
      input: { audioAssetId, language: 'es', method: 'DTW' }
    });
  });

  it.each([speechRequest, subtitleRequest])(
    'accepts an explicit result to reuse',
    (request) => {
      const value = {
        ...request,
        reuseResultId: resultId
      };

      expect(narrationOperationRequestSchema.parse(value).reuseResultId).toBe(
        resultId
      );
    }
  );

  it.each([
    { productionId: 'invalid' },
    { reuseResultId: 'invalid' },
    { kind: 'UNKNOWN' },
    { status: 'SUCCEEDED' },
    { resultId },
    { engine: 'other-engine' },
    { input: { audioAssetId } }
  ])('rejects invalid synthesis request: %j', (patch) => {
    expect(
      narrationOperationRequestSchema.safeParse({
        ...speechRequest,
        ...patch
      }).success
    ).toBe(false);
  });

  it('rejects synthesis inputs in subtitle requests', () => {
    expect(
      narrationOperationRequestSchema.safeParse({
        ...subtitleRequest,
        input: speechInput
      }).success
    ).toBe(false);
  });
});

describe('narration operation states', () => {
  it.each([pending, running, cancelling, succeeded, failed, cancelled])(
    'accepts a valid operation state',
    (value) => {
      expect(narrationOperationSchema.parse(value)).toEqual(value);
    }
  );

  it('accepts explicit reuse of an existing result', () => {
    const value = { ...succeeded, reused: true };

    expect(narrationOperationSchema.parse(value)).toEqual(value);
  });

  it.each([failed, cancelled])(
    'allows failure or cancellation before execution starts',
    (value) => {
      const terminal = { ...value, startedAt: null };

      expect(narrationOperationSchema.parse(terminal)).toEqual(terminal);
    }
  );

  it('allows immediate completion when a compatible result is reused', () => {
    const value = {
      ...succeeded,
      startedAt: createdAt,
      finishedAt: createdAt,
      reused: true
    };

    expect(narrationOperationSchema.parse(value)).toEqual(value);
  });

  it.each([
    { ...pending, startedAt },
    { ...pending, resultId },
    { ...running, finishedAt },
    { ...running, resultId },
    { ...running, progress: 50 },
    { ...running, stage: 'UNKNOWN' },
    { ...cancelling, resultId },
    { ...succeeded, resultId: undefined },
    { ...succeeded, reused: undefined },
    { ...succeeded, startedAt: null },
    { ...succeeded, error: failed.error },
    { ...failed, error: undefined },
    { ...failed, resultId },
    { ...cancelled, error: failed.error },
    { ...cancelled, resultId },
    { ...cancelled, finishedAt: undefined }
  ])('rejects inconsistent operation states', (value) => {
    expect(narrationOperationSchema.safeParse(value).success).toBe(false);
  });

  it.each([
    { ...running, stage: 'TRANSCRIBING' },
    { ...running, stage: 'SEGMENTING' },
    {
      ...running,
      kind: 'SUBTITLE_GENERATION',
      stage: 'SYNTHESIZING'
    }
  ])('rejects stages that do not match the operation kind', (value) => {
    expect(narrationOperationSchema.safeParse(value).success).toBe(false);
  });

  it.each(['PREPARING', 'TRANSCRIBING', 'SEGMENTING', 'FINALIZING'])(
    'accepts subtitle generation stage %s',
    (stage) => {
      expect(
        narrationOperationSchema.safeParse({
          ...running,
          kind: 'SUBTITLE_GENERATION',
          stage
        }).success
      ).toBe(true);
    }
  );

  it.each([
    {
      ...running,
      startedAt: '2026-12-21T13:59:59.000Z'
    },
    {
      ...succeeded,
      finishedAt: createdAt
    },
    {
      ...cancelled,
      startedAt: null,
      finishedAt: '2026-12-21T13:59:59.000Z'
    },
    {
      ...pending,
      createdAt: 'invalid'
    }
  ])('rejects invalid operation timestamps', (value) => {
    expect(narrationOperationSchema.safeParse(value).success).toBe(false);
  });

  it.each([
    { code: 'UNKNOWN' },
    { message: '   ' },
    { retryable: undefined },
    { stack: 'internal details' }
  ])('rejects invalid public error metadata: %j', (patch) => {
    expect(
      narrationOperationSchema.safeParse({
        ...failed,
        error: { ...failed.error, ...patch }
      }).success
    ).toBe(false);
  });
});

describe('durable narration results', () => {
  it.each([speechResult, subtitleResult])(
    'accepts a durable result independent of operation state',
    (result) => {
      expect(narrationResultSchema.parse(result)).toEqual(result);
    }
  );

  it.each([
    { id: 'invalid' },
    { compatibilityKey: 'invalid' },
    { createdAt: 'invalid' },
    { productionId: 'invalid' },
    { status: 'SUCCEEDED' },
    { operationId },
    { output: subtitleOutput },
    { audioAssetId: undefined },
    { assetFileId: undefined },
    { outputPath: 'audio.wav' }
  ])('rejects invalid durable synthesis result', (patch) => {
    expect(
      narrationResultSchema.safeParse({
        ...speechResult,
        ...patch
      }).success
    ).toBe(false);
  });

  it('continues enforcing voice permissions in durable results', () => {
    expect(
      narrationResultSchema.safeParse({
        ...speechResult,
        output: {
          ...speechOutput,
          input: { ...speechInput, purpose: 'COMMERCIAL' }
        }
      }).success
    ).toBe(false);
  });

  it('continues enforcing word conservation in durable subtitle results', () => {
    expect(
      narrationResultSchema.safeParse({
        ...subtitleResult,
        output: {
          ...subtitleOutput,
          groups: [
            {
              ...subtitleOutput.groups[0],
              text: 'Hoy.'
            }
          ]
        }
      }).success
    ).toBe(false);
  });

  it('rejects style and local paths as part of subtitle result metadata', () => {
    expect(
      narrationResultSchema.safeParse({
        ...subtitleResult,
        style: {}
      }).success
    ).toBe(false);

    expect(
      narrationResultSchema.safeParse({
        ...subtitleResult,
        path: 'subtitles.srt'
      }).success
    ).toBe(false);
  });
});
