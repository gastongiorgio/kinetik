import type { AssetFileAvailability } from '@kinetik/contracts';

export class MediaAssetAvailabilityTransitionError extends Error {
  constructor(
    public readonly assetId: string,
    public readonly currentAvailability: AssetFileAvailability,
    public readonly requestedAvailability: AssetFileAvailability
  ) {
    super('The media asset availability transition is not allowed');

    this.name = 'MediaAssetAvailabilityTransitionError';
  }
}
