import { useState, type CSSProperties } from 'react';

import type {
  CompositionDocument,
  CompositionTemporalElement,
  MediaAsset
} from '@kinetik/contracts';

import { getMediaAssetContentUrl } from '@/lib/api/resources';

interface EditorCanvasProps {
  composition: CompositionDocument;
  elements: readonly CompositionTemporalElement[];
  selectedElementId: string | null;
  assets: readonly MediaAsset[];
  onSelectElement: (id: string | null) => void;
}

function canvasUnit(value: number, canvasWidth: number): string {
  return `${(value / canvasWidth) * 100}cqw`;
}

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
  mediaType: 'IMAGE' | 'VIDEO';
  fit: 'CONTAIN' | 'COVER' | 'STRETCH';
}

function MediaPreview({ source, mediaType, fit }: MediaPreviewProps) {
  const [failed, setFailed] = useState(false);

  const objectFit = {
    CONTAIN: 'contain',
    COVER: 'cover',
    STRETCH: 'fill'
  } as const;

  if (failed) {
    return <MediaPlaceholder />;
  }

  if (mediaType === 'IMAGE') {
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
    <video
      src={source}
      muted
      playsInline
      preload="metadata"
      aria-hidden="true"
      onError={() => setFailed(true)}
      className="pointer-events-none size-full"
      style={{
        objectFit: objectFit[fit]
      }}
    />
  );
}

function ElementContent({
  element,
  composition,
  assets
}: {
  element: CompositionTemporalElement;
  composition: CompositionDocument;
  assets: readonly MediaAsset[];
}) {
  const canvasWidth = composition.canvas.width;

  switch (element.type) {
    case 'TEXT': {
      const properties = element.properties;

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
            fontSize: canvasUnit(properties.fontSize, canvasWidth),
            fontWeight: properties.fontWeight,
            fontStyle: properties.fontStyle === 'ITALIC' ? 'italic' : 'normal',
            textAlign: alignment[properties.alignment],
            lineHeight: properties.lineHeight,
            letterSpacing: canvasUnit(properties.letterSpacing, canvasWidth)
          }}
        >
          <span className="w-full whitespace-pre-wrap wrap-break-word">
            {properties.text}
          </span>
        </div>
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
          mediaType={element.type}
          fit={element.properties.fit}
        />
      );
    }
  }
}

export function EditorCanvas({
  composition,
  elements,
  selectedElementId,
  assets,
  onSelectElement
}: EditorCanvasProps) {
  const { width, height, backgroundColor } = composition.canvas;

  const previewMaxHeight = 520;

  return (
    <section
      aria-label="Lienzo de composición"
      className="workspace-panel min-w-0 overflow-hidden rounded-xl border bg-card desktop:flex desktop:h-full desktop:min-h-0 desktop:flex-col"
    >
      <header className="workspace-panel-header flex shrink-0 items-center justify-between gap-2 px-3 py-2">
        <h2 className="text-[0.8125rem] font-semibold">Lienzo</h2>

        <span className="text-xs text-muted-foreground">
          {width} × {height} px
        </span>
      </header>

      <div className="flex min-h-80 items-center justify-center overflow-hidden bg-canvas p-4 sm:p-6 desktop:min-h-0 desktop:min-w-0 desktop:flex-1 desktop:p-2.5 desktop:[container-type:size] desktop:[--editor-stage-height:100cqh]">
        <div
          data-testid="composition-canvas"
          className="workspace-preview relative isolate shrink-0 overflow-hidden"
          style={{
            width: `min(100%, calc(var(--editor-stage-height, ${previewMaxHeight}px) * ${width / height}))`,
            aspectRatio: `${width} / ${height}`,
            containerType: 'inline-size',
            backgroundColor
          }}
        >
          <button
            type="button"
            aria-label="Quitar selección desde el lienzo"
            className="absolute inset-0 cursor-default"
            onClick={() => onSelectElement(null)}
          />

          {elements
            .filter((element) => element.visible)
            .map((element) => {
              const transform = element.transform;

              const selected = selectedElementId === element.id;

              const position: CSSProperties = {
                left: `${(transform.x / width) * 100}%`,
                top: `${(transform.y / height) * 100}%`,
                width: `${(transform.width / width) * 100}%`,
                height: `${(transform.height / height) * 100}%`,
                transform: `rotate(${transform.rotation}deg)`
              };

              return (
                <button
                  key={element.id}
                  type="button"
                  aria-label={`Seleccionar en lienzo: ${element.name}`}
                  aria-pressed={selected}
                  className="absolute cursor-pointer border-0 bg-transparent p-0 text-left outline-none focus-visible:outline-2 focus-visible:outline-ring"
                  style={position}
                  onClick={() => onSelectElement(element.id)}
                >
                  <div
                    className="pointer-events-none size-full overflow-hidden"
                    style={{
                      opacity: element.opacity
                    }}
                  >
                    <ElementContent
                      element={element}
                      composition={composition}
                      assets={assets}
                    />
                  </div>

                  {selected && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 border-2 border-selected-border"
                    />
                  )}
                </button>
              );
            })}
        </div>
      </div>

      <footer className="shrink-0 border-t px-3 py-1.5 text-center text-[0.6875rem] text-muted-foreground">
        Vista de edición · Ajustada al espacio disponible
      </footer>
    </section>
  );
}
