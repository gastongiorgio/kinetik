import { fileURLToPath } from 'node:url';

import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';

import type { EnvironmentVariables } from '../config/env.schema.js';

import {
  SpeechSynthesisError,
  type SpeechSynthesizer
} from './application/ports/speech-synthesizer.js';

import { VoiceCatalog } from './domain/voice-catalog.js';

import { builtinVoiceProfiles } from './infrastructure/builtin-voice-profiles.js';
import { LocalVoiceReferenceResolver } from './infrastructure/local-voice-reference-resolver.js';
import { LocalQwenRuntime } from './infrastructure/qwen/local-qwen-runtime.js';
import { QwenSpeechSynthesizer } from './infrastructure/qwen/qwen-speech-synthesizer.js';

export const SPEECH_SYNTHESIZER = Symbol('SPEECH_SYNTHESIZER');

const synthesisScript = fileURLToPath(
  new URL('../../runtime/qwen/synthesize.py', import.meta.url)
);

@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: VoiceCatalog,
      useFactory: () => new VoiceCatalog(builtinVoiceProfiles)
    },
    {
      provide: SPEECH_SYNTHESIZER,
      inject: [ConfigService, VoiceCatalog],
      useFactory: (
        config: ConfigService<EnvironmentVariables, true>,
        catalog: VoiceCatalog
      ): SpeechSynthesizer => {
        const python = config.get('QWEN_PYTHON_PATH', {
          infer: true
        });

        const references = config.get('VOICE_REFERENCES_ROOT', {
          infer: true
        });

        if (!python || !references) {
          return {
            async synthesize(_input, signal) {
              signal?.throwIfAborted();

              throw new SpeechSynthesisError('ENGINE_UNAVAILABLE');
            }
          };
        }

        const resolver = new LocalVoiceReferenceResolver(catalog, references);

        const runtime = new LocalQwenRuntime({
          executable: python,
          args: ['-I', '-B', synthesisScript]
        });

        return new QwenSpeechSynthesizer(resolver, runtime);
      }
    }
  ],
  exports: [VoiceCatalog, SPEECH_SYNTHESIZER]
})
export class NarrationModule {}
