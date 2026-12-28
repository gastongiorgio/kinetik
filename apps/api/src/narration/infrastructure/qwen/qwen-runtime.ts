export interface QwenRuntimeRequest {
  text: string;
  transcript: string;
  referenceBase64: string;
  checksum: string;
}

export interface QwenRuntimeResult {
  response: unknown;
  audio: Buffer;
}

export interface QwenRuntime {
  describe?(signal?: AbortSignal): Promise<unknown>;
  execute(
    request: QwenRuntimeRequest,
    signal?: AbortSignal
  ): Promise<QwenRuntimeResult>;
}
