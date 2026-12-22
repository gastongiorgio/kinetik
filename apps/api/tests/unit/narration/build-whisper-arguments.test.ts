import { describe, expect, it } from 'vitest';

import {
  buildWhisperArguments,
  type WhisperArguments
} from '../../../src/narration/infrastructure/whisper/build-whisper-arguments.js';

const options: WhisperArguments = {
  modelPath: '/models/ggml-small.bin',
  audioPath: '/audio/prepared.wav',
  outputPrefix: '/results/transcription',
  language: 'es',
  method: 'DTW',
  threads: 8
};

describe('buildWhisperArguments', () => {
  it('builds DTW arguments', () => {
    expect(buildWhisperArguments(options)).toEqual([
      '-m',
      options.modelPath,
      '-f',
      options.audioPath,
      '-l',
      'es',
      '-t',
      '8',
      '-ng',
      '-nfa',
      '-dtw',
      'small',
      '-ojf',
      '-of',
      options.outputPrefix
    ]);
  });

  it('builds conventional arguments', () => {
    expect(
      buildWhisperArguments({
        ...options,
        method: 'CONVENTIONAL'
      })
    ).toEqual([
      '-m',
      options.modelPath,
      '-f',
      options.audioPath,
      '-l',
      'es',
      '-t',
      '8',
      '-ng',
      '-ml',
      '1',
      '-sow',
      '-ojf',
      '-of',
      options.outputPrefix
    ]);
  });

  it.each([0, -1, 65, 1.5, NaN, Infinity])(
    'rejects invalid thread count %s',
    (threads) => {
      expect(() => buildWhisperArguments({ ...options, threads })).toThrow(
        'INVALID_WHISPER_THREAD_COUNT'
      );
    }
  );

  it.each([1, 64])('accepts %i threads', (threads) => {
    const args = buildWhisperArguments({ ...options, threads });
    expect(args[args.indexOf('-t') + 1]).toBe(String(threads));
  });

  it('preserves paths containing spaces', () => {
    const audioPath = '/my audio/prepared file.wav';
    const args = buildWhisperArguments({ ...options, audioPath });
    expect(args[args.indexOf('-f') + 1]).toBe(audioPath);
  });

  it('rejects unsupported methods at runtime', () => {
    expect(() =>
      buildWhisperArguments({
        ...options,
        method: 'UNKNOWN' as WhisperArguments['method']
      })
    ).toThrow();
  });

  it('rejects invalid language values', () => {
    expect(() =>
      buildWhisperArguments({
        ...options,
        language: '--help'
      })
    ).toThrow();
  });
});
