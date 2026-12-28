import { useState } from 'react';

import type {
  CompositionDocument,
  CompositionSubtitleDisplay,
  CompositionTemporalElement,
  CompositionTextProperties,
  MediaAsset
} from '@kinetik/contracts';

import { getMediaAssetContentUrl } from '@/lib/api/resources';

import { canvasUnit } from './composition-visual-layout';

import { CompositionVideoPreview } from './composition-video-preview';

import type { VideoPlaybackTarget } from './composition-video-playback';

function resolveMediaAsset(
  element: CompositionTemporalElement,
  composition: CompositionDocument,
  assets: readonly MediaAsset[]
): MediaAsset | undefined {
  if (element.type !== 'IMAGE' && element.type !== 'VIDEO') {
    return undefined;
  }

  const resourceId = element.properties.resourceId;

  const resource = composition.resources.find(
    (candidate) => candidate.id.toLowerCase() === resourceId.toLowerCase()
  );

  if (
    !resource ||
    !resource.assetFileId ||
    resource.mediaType !== element.type
  ) {
    return undefined;
  }

  const assetFileId = resource.assetFileId.toLowerCase();

  return assets.find(
    (asset) =>
      asset.file.id.toLowerCase() === assetFileId &&
      asset.file.checksum.toLowerCase() === resource.checksum.toLowerCase() &&
      asset.file.metadata.mediaType === resource.mediaType &&
      asset.file.availability === 'AVAILABLE'
  );
}

function MediaPlaceholder() {
  return (
    <div className="flex size-full items-center justify-center overflow-hidden bg-neutral-200 p-1 text-center text-[2cqw] text-neutral-700">
      Recurso no disponible
    </div>
  );
}

interface MediaPreviewProps {
  source: string;
  videoTarget?: VideoPlaybackTarget;
  audioGain?: number;
  fit: 'CONTAIN' | 'COVER' | 'STRETCH';
}

function MediaPreview({
  source,
  videoTarget,
  audioGain,
  fit
}: MediaPreviewProps) {
  const [failed, setFailed] = useState(false);

  const objectFit = {
    CONTAIN: 'contain',
    COVER: 'cover',
    STRETCH: 'fill'
  } as const;

  if (failed) {
    return <MediaPlaceholder />;
  }

  if (!videoTarget) {
    return (
      <img
        src={source}
        alt=""
        draggable={false}
        onError={() => setFailed(true)}
        className="pointer-events-none size-full"
        style={{
          objectFit: objectFit[fit]
        }}
      />
    );
  }

  return (
    <CompositionVideoPreview
      source={source}
      objectFit={objectFit[fit]}
      target={videoTarget}
      audioGain={audioGain}
      onError={() => setFailed(true)}
    />
  );
}

export function CompositionTextContent({
  properties,
  canvasWidth,
  highlight
}: {
  properties: CompositionTextProperties;
  canvasWidth: number;
  highlight?: CompositionSubtitleDisplay['highlight'];
}) {
  const verticalAlignment = {
    TOP: 'flex-start',
    MIDDLE: 'center',
    BOTTOM: 'flex-end'
  } as const;

  const alignment = {
    LEFT: 'left',
    CENTER: 'center',
    RIGHT: 'right'
  } as const;

  return (
    <div
      className="flex size-full flex-col overflow-hidden"
      style={{
        justifyContent: verticalAlignment[properties.verticalAlignment],
        color: properties.color,
        fontFamily: properties.fontFamily,
        fontSynthesis: 'none',
        fontSize: canvasUnit(properties.fontSize, canvasWidth),
        fontWeight: properties.fontWeight,
        fontStyle: properties.fontStyle === 'ITALIC' ? 'italic' : 'normal',
        textAlign: alignment[properties.alignment],
        lineHeight: properties.lineHeight,
        letterSpacing: canvasUnit(properties.letterSpacing, canvasWidth)
      }}
    >
      <span
        className="w-full shrink-0 whitespace-pre-wrap wrap-break-word after:content-[attr(data-text-end)]"
        data-text-end={
          properties.text === '' || properties.text.endsWith('\n')
            ? '\u200B'
            : undefined
        }
      >
        {highlight ? (
          <>
            {properties.text.slice(0, highlight.start)}
            <span
              style={{ color: highlight.color }}
              data-subtitle-highlight="true"
            >
              {properties.text.slice(highlight.start, highlight.end)}
            </span>
            {properties.text.slice(highlight.end)}
          </>
        ) : (
          properties.text
        )}
      </span>
    </div>
  );
}

export function CompositionElementContent({
  element,
  composition,
  assets,
  videoTarget
}: {
  element: CompositionTemporalElement;
  composition: CompositionDocument;
  assets: readonly MediaAsset[];
  videoTarget?: VideoPlaybackTarget;
}) {
  const canvasWidth = composition.canvas.width;

  switch (element.type) {
    case 'TEXT': {
      return (
        <CompositionTextContent
          properties={element.properties}
          canvasWidth={canvasWidth}
        />
      );
    }

    case 'SHAPE': {
      const properties = element.properties;

      return (
        <div
          className="size-full"
          style={{
            backgroundColor: properties.fillColor ?? 'transparent',
            borderRadius:
              properties.shape === 'ELLIPSE'
                ? '50%'
                : canvasUnit(properties.cornerRadius, canvasWidth),
            borderStyle: properties.stroke ? 'solid' : 'none',
            borderColor: properties.stroke?.color ?? 'transparent',
            borderWidth: properties.stroke
              ? canvasUnit(properties.stroke.width, canvasWidth)
              : 0
          }}
        />
      );
    }

    case 'IMAGE':
    case 'VIDEO': {
      const asset = resolveMediaAsset(element, composition, assets);

      if (!asset) {
        return <MediaPlaceholder />;
      }

      const source = getMediaAssetContentUrl(asset.id);

      return (
        <MediaPreview
          key={source}
          source={source}
          videoTarget={
            element.type === 'VIDEO'
              ? (videoTarget ?? {
                  sourceTimeMs: element.properties.sourceStartMs,
                  isPlaying: false
                })
              : undefined
          }
          audioGain={
            element.type === 'VIDEO' &&
            asset.file.metadata.mediaType === 'VIDEO' &&
            asset.file.metadata.audioCodec !== null
              ? element.properties.audioGain
              : 0
          }
          fit={element.properties.fit}
        />
      );
    }
  }
}
