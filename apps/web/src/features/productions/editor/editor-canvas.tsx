import { useState, type CSSProperties } from 'react';
import { Minus, Plus } from 'lucide-react';

import { Button } from '@/components/ui/button';

import type {
  CompositionDocument,
  CompositionTemporalElement,
  MediaAsset
} from '@kinetik/contracts';

import { getMediaAssetContentUrl } from '@/lib/api/resources';

const MIN_ZOOM = 50;
const MAX_ZOOM = 200;
const ZOOM_LEVELS = [50, 62.5, 75, 87.5, 100, 125, 150, 175, 200];
const FIT_ZOOM = 100;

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

  const [zoomIndex, setZoomIndex] = useState(ZOOM_LEVELS.indexOf(FIT_ZOOM));

  const zoom = ZOOM_LEVELS[zoomIndex] ?? FIT_ZOOM;

  const previewMaxHeight = 520;

  const canvasStyle: CSSProperties & {
    '--editor-zoom': number;
  } = {
    '--editor-zoom': zoom / FIT_ZOOM,
    width: `calc(min(100cqw, calc(var(--editor-stage-height, ${previewMaxHeight}px) * ${width / height})) * var(--editor-zoom))`,
    aspectRatio: `${width} / ${height}`,
    containerType: 'inline-size',
    backgroundColor
  };

  function zoomOut() {
    setZoomIndex((current) => Math.max(0, current - 1));
  }

  function zoomIn() {
    setZoomIndex((current) => Math.min(ZOOM_LEVELS.length - 1, current + 1));
  }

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

      <div className="flex min-h-80 max-h-[36rem] min-w-0 overflow-auto overscroll-contain bg-canvas p-4 [container-type:inline-size] sm:p-6 desktop:min-h-0 desktop:max-h-none desktop:flex-1 desktop:p-2.5 desktop:[container-type:size] desktop:[--editor-stage-height:100cqh]">
        <div
          data-testid="composition-canvas"
          className="workspace-preview relative isolate m-auto shrink-0 overflow-hidden"
          style={canvasStyle}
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

      <footer
        aria-label="Controles de visualización"
        className="flex shrink-0 flex-wrap items-center justify-center gap-2 border-t px-2 py-1.5"
      >
        <span className="text-xs text-muted-foreground">Zoom</span>

        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label="Alejar lienzo"
          title="Alejar lienzo"
          disabled={zoom <= MIN_ZOOM}
          onClick={zoomOut}
        >
          <Minus aria-hidden="true" />
        </Button>

        <input
          type="range"
          aria-label="Zoom del lienzo"
          aria-valuetext={`${zoom}% del ajuste automático`}
          min={0}
          max={ZOOM_LEVELS.length - 1}
          step={1}
          value={zoomIndex}
          onChange={(event) => setZoomIndex(Number(event.target.value))}
          className="h-4 w-20 cursor-pointer accent-primary focus-visible:outline-2 focus-visible:outline-ring sm:w-24"
        />

        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label="Acercar lienzo"
          title="Acercar lienzo"
          disabled={zoom >= MAX_ZOOM}
          onClick={zoomIn}
        >
          <Plus aria-hidden="true" />
        </Button>

        <span className="min-w-10 text-center text-xs tabular-nums">
          {zoom}%
        </span>

        <Button
          type="button"
          variant="outline"
          size="xs"
          aria-label="Ajustar al espacio disponible"
          title="Restablecer el ajuste automático"
          disabled={zoom === FIT_ZOOM}
          onClick={() => setZoomIndex(ZOOM_LEVELS.indexOf(FIT_ZOOM))}
        >
          Ajustar
        </Button>
      </footer>
    </section>
  );
}
