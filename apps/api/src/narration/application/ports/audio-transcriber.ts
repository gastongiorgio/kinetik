import type {
  NarrationOperationError,
  TranscriptionInput,
  TranscriptionResult,
  TranscriptionSource
} from '@kinetik/contracts';

export interface TranscriptionAudio {
  audioAssetId: string;
  source: TranscriptionSource;
  audio: Buffer;
}

export class TranscriptionError extends Error {
  constructor(
    public readonly code: NarrationOperationError['code'],
    options?: ErrorOptions
  ) {
    super(code, options);
    this.name = 'TranscriptionError';
  }
}

export interface AudioTranscriber {
  describe?(
    input: TranscriptionInput,
    signal?: AbortSignal
  ): Promise<TranscriptionResult['engine']>;
  transcribe(
    input: TranscriptionInput,
    audio: TranscriptionAudio,
    signal?: AbortSignal
  ): Promise<TranscriptionResult>;
}
