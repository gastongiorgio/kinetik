import type {
  NarrationOperationError,
  SpeechSynthesisInput,
  SpeechSynthesisResult
} from '@kinetik/contracts';

export interface SynthesizedSpeech {
  output: SpeechSynthesisResult;
  audio: Buffer;
}

export class SpeechSynthesisError extends Error {
  constructor(
    public readonly code: NarrationOperationError['code'],
    options?: ErrorOptions
  ) {
    super(code, options);
    this.name = 'SpeechSynthesisError';
  }
}

export interface SpeechSynthesizer {
  synthesize(
    input: SpeechSynthesisInput,
    signal?: AbortSignal
  ): Promise<SynthesizedSpeech>;
}
