import type {
  CompositionDocument,
  CompositionImageElement,
  CompositionResourceReference,
  CompositionVideoElement,
  MediaAsset
} from '@kinetik/contracts';

export interface MediaInsertionPoint {
  x: number;
  y: number;
}

interface MediaInsertion {
  element: CompositionImageElement | CompositionVideoElement;
  resources: CompositionResourceReference[];
  maxDurationMs: number | null;
}

function sameId(first: string, second: string): boolean {
  return first.toLowerCase() === second.toLowerCase();
}

export function canAccessMediaAsset(
  asset: MediaAsset,
  projectId: string,
  productionId: string
): boolean {
  if (asset.file.availability !== 'AVAILABLE') {
    return false;
  }

  const scope = asset.scope;

  if (scope.type === 'GLOBAL') {
    return true;
  }

  if (!sameId(scope.projectId, projectId)) {
    return false;
  }

  return scope.type === 'PROJECT' || sameId(scope.productionId, productionId);
}

export function canInsertMediaAsset(
  asset: MediaAsset,
  mode: CompositionDocument['mode'],
  projectId: string,
  productionId: string
): boolean {
  const mediaType = asset.file.metadata.mediaType;

  if (mediaType === 'AUDIO' || (mediaType === 'VIDEO' && mode === 'STATIC')) {
    return false;
  }

  return canAccessMediaAsset(asset, projectId, productionId);
}

function getElementName(
  name: string,
  existingNames: readonly string[]
): string {
  const names = new Set(existingNames);

  if (!names.has(name)) {
    return name;
  }

  let index = 2;

  while (true) {
    const suffix = ` ${index}`;

    const candidate = name.slice(0, 120 - suffix.length) + suffix;

    if (!names.has(candidate)) {
      return candidate;
    }

    index += 1;
  }
}

export function createMediaInsertion(
  composition: CompositionDocument,
  asset: MediaAsset,
  elementId: string,
  resourceId: string,
  existingNames: readonly string[],
  point?: MediaInsertionPoint
): MediaInsertion | null {
  const metadata = asset.file.metadata;

  if (metadata.mediaType === 'AUDIO') {
    return null;
  }

  if (
    point &&
    (!Number.isFinite(point.x) ||
      !Number.isFinite(point.y) ||
      point.x < 0 ||
      point.y < 0 ||
      point.x > composition.canvas.width ||
      point.y > composition.canvas.height)
  ) {
    return null;
  }

  const existingResource = composition.resources.find(
    (resource) =>
      resource.assetFileId !== null &&
      sameId(resource.assetFileId, asset.file.id) &&
      resource.checksum.toLowerCase() === asset.file.checksum.toLowerCase() &&
      resource.mediaType === metadata.mediaType &&
      (metadata.mediaType === 'IMAGE' ||
        (resource.mediaType === 'VIDEO' &&
          resource.durationMs === metadata.durationMs))
  );

  const referenceBase = {
    id: resourceId,
    assetFileId: asset.file.id,
    name: asset.name,
    checksum: asset.file.checksum
  };

  const resource: CompositionResourceReference =
    existingResource ??
    (metadata.mediaType === 'IMAGE'
      ? {
          ...referenceBase,
          mediaType: 'IMAGE'
        }
      : {
          ...referenceBase,
          mediaType: 'VIDEO',
          durationMs: metadata.durationMs
        });

  const scale = Math.min(
    1,
    (composition.canvas.width * 0.8) / metadata.width,
    (composition.canvas.height * 0.8) / metadata.height
  );

  const width = metadata.width * scale;
  const height = metadata.height * scale;

  const base = {
    id: elementId,
    name: getElementName(asset.name, existingNames),
    transform: {
      x: Math.max(
        0,
        Math.min(
          composition.canvas.width - width,
          (point?.x ?? composition.canvas.width / 2) - width / 2
        )
      ),
      y: Math.max(
        0,
        Math.min(
          composition.canvas.height - height,
          (point?.y ?? composition.canvas.height / 2) - height / 2
        )
      ),
      width,
      height,
      rotation: 0
    },
    opacity: 1,
    visible: true
  };

  const element: CompositionImageElement | CompositionVideoElement =
    metadata.mediaType === 'IMAGE'
      ? {
          ...base,
          type: 'IMAGE',
          properties: {
            resourceId: resource.id,
            fit: 'CONTAIN'
          }
        }
      : {
          ...base,
          type: 'VIDEO',
          properties: {
            resourceId: resource.id,
            fit: 'CONTAIN',
            sourceStartMs: 0,
            audioGain: 1
          }
        };

  return {
    element,
    resources: existingResource
      ? composition.resources
      : [...composition.resources, resource],
    maxDurationMs: metadata.mediaType === 'VIDEO' ? metadata.durationMs : null
  };
}
