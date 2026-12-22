import { Module } from '@nestjs/common';

import { ResourcesModule } from '../resources/resources.module.js';

import { MediaAssetsService } from '../resources/application/media-assets.service.js';

import { NarrationModule } from './narration.module.js';

import { VoiceCatalog } from './domain/voice-catalog.js';

import { StoreNarrationAudioUseCase } from './application/use-cases/store-narration-audio.use-case.js';

@Module({
  imports: [NarrationModule, ResourcesModule],
  providers: [
    {
      provide: StoreNarrationAudioUseCase,
      inject: [VoiceCatalog, MediaAssetsService],
      useFactory: (catalog: VoiceCatalog, resources: MediaAssetsService) =>
        new StoreNarrationAudioUseCase(catalog, resources)
    }
  ],
  exports: [StoreNarrationAudioUseCase]
})
export class NarrationResourcesModule {}
