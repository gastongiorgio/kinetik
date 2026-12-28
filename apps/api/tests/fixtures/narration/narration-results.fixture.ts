import { randomUUID } from 'node:crypto';

import { narrationResultSchema } from '@kinetik/contracts';

export function createNarrationResultsFixture() {
  const projectId = randomUUID();
  const productionId = randomUUID();
  const audioAssetId = randomUUID();
  const assetFileId = randomUUID();
  const referenceId = randomUUID();

  const speechInput = {
    voiceProfile: { id: 'sample-voice', version: 1 },
    text: 'Organizá tus gastos.',
    purpose: 'PRIVATE_EVALUATION'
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

  const speech = narrationResultSchema.parse({
    id: randomUUID(),
    productionId,
    createdAt: '2026-12-22T10:00:00.000Z',
    compatibilityKey: 'd'.repeat(64),
    kind: 'SPEECH_SYNTHESIS',
    audioAssetId,
    assetFileId,
    output: speechOutput
  });

  const subtitles = narrationResultSchema.parse({
    id: randomUUID(),
    productionId,
    createdAt: '2026-12-22T10:01:00.000Z',
    compatibilityKey: 'e'.repeat(64),
    kind: 'SUBTITLE_GENERATION',
    output: subtitleOutput
  });

  if (
    speech.kind !== 'SPEECH_SYNTHESIS' ||
    subtitles.kind !== 'SUBTITLE_GENERATION'
  ) {
    throw new Error('Invalid narration fixtures');
  }

  return {
    projectId,
    productionId,
    audioAssetId,
    assetFileId,
    speech,
    subtitles
  };
}
