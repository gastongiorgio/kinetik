import type {
  TranscriptionLanguage,
  TranscriptionMethod
} from '@kinetik/contracts';

export const WHISPER_MODEL = 'small';

export const WHISPER_MODEL_CHECKSUM =
  '1be3a9b2063867b937e64e2ec7483364a79917e157fa98c5d94b5c1fffea987b';

export interface WhisperRuntimeRequest {
  audio: Buffer;
  language: TranscriptionLanguage;
  method: TranscriptionMethod;
}

export interface WhisperRuntimeResult {
  rawOutput: unknown;
  version: string;
  modelChecksum: string;
  threads: number;
  dtwEnabled: boolean;
}

export interface WhisperRuntime {
  describe?(
    signal?: AbortSignal
  ): Promise<
    Pick<WhisperRuntimeResult, 'version' | 'modelChecksum' | 'threads'>
  >;
  execute(
    request: WhisperRuntimeRequest,
    signal?: AbortSignal
  ): Promise<WhisperRuntimeResult>;
}
