import type {
  CompositionScene,
  CompositionTemporalElementType,
  CompositionTemporalLayer
} from '@kinetik/contracts';

import { EyeOff, Image, Lock, Square, Type, Video } from 'lucide-react';

import { formatSceneDurationSeconds } from '../editor-scene-duration';

interface SceneDurationPreview {
  sceneId: string;
  durationMs: number;
}

interface EditorTimelineLayersProps {
  scenes: readonly CompositionScene[];
  pixelsPerSecond: number;
  activeSceneId: string;
  selectedElementId: string | null;
  sceneDurationPreview: SceneDurationPreview | null;
  selectionDisabled: boolean;
  onSelectLayer: (sceneId: string, elementId: string) => void;
}

interface TimelineLayerBlock {
  sceneId: string;
  sceneIndex: number;
  layer: CompositionTemporalLayer;
  startMs: number;
}

const layerIcons = {
  TEXT: Type,
  IMAGE: Image,
  VIDEO: Video,
  SHAPE: Square
} satisfies Record<CompositionTemporalElementType, typeof Type>;

const layerLabels: Record<CompositionTemporalElementType, string> = {
  TEXT: 'Texto',
  IMAGE: 'Imagen',
  VIDEO: 'Video',
  SHAPE: 'Forma'
};

const layerColors: Record<CompositionTemporalElementType, string> = {
  TEXT: 'bg-cyan-100 text-cyan-950 dark:bg-cyan-900 dark:text-cyan-100',
  IMAGE: 'bg-teal-100 text-teal-950 dark:bg-teal-900 dark:text-teal-100',
  VIDEO: 'bg-blue-100 text-blue-950 dark:bg-blue-900 dark:text-blue-100',
  SHAPE: 'bg-slate-200 text-slate-900 dark:bg-slate-700 dark:text-slate-100'
};

function buildTimelineRows(
  scenes: readonly CompositionScene[],
  preview: SceneDurationPreview | null
) {
  const rows: TimelineLayerBlock[][] = [];

  let sceneStartMs = 0;

  for (const [sceneIndex, scene] of scenes.entries()) {
    const orderedLayers = [...scene.layers].reverse();

    for (const [rowIndex, layer] of orderedLayers.entries()) {
      const row = rows[rowIndex] ?? [];

      row.push({
        sceneId: scene.id,
        sceneIndex,
        layer,
        startMs: sceneStartMs + layer.startMs
      });

      rows[rowIndex] = row;
    }

    sceneStartMs +=
      preview?.sceneId === scene.id ? preview.durationMs : scene.durationMs;
  }

  return {
    rows,
    totalDurationMs: sceneStartMs
  };
}

export function EditorTimelineLayers({
  scenes,
  pixelsPerSecond,
  activeSceneId,
  selectedElementId,
  sceneDurationPreview,
  selectionDisabled,
  onSelectLayer
}: EditorTimelineLayersProps) {
  const { rows, totalDurationMs } = buildTimelineRows(
    scenes,
    sceneDurationPreview
  );

  if (rows.length === 0) {
    return null;
  }

  function toPixels(milliseconds: number) {
    return (milliseconds / 1000) * pixelsPerSecond;
  }

  return (
    <div
      role="group"
      aria-label="Elementos de la línea de tiempo"
      className="space-y-0.5 px-0.5 pb-1"
      style={{ minWidth: toPixels(totalDurationMs) + 48 }}
    >
      {rows.map((row, rowIndex) => (
        <div
          key={rowIndex}
          data-timeline-row={rowIndex}
          className="relative h-7 shrink-0 rounded-sm bg-muted/60"
        >
          {row.map(({ sceneId, sceneIndex, layer, startMs }) => {
            const { element, durationMs } = layer;

            const selected =
              sceneId === activeSceneId && element.id === selectedElementId;

            const Icon = layerIcons[element.type];

            const endMs = startMs + durationMs;

            const description =
              `${element.name} · ${layerLabels[element.type]} · ` +
              `${formatSceneDurationSeconds(startMs)}–` +
              `${formatSceneDurationSeconds(endMs)} s`;

            return (
              <button
                key={`${sceneId}:${element.id}`}
                type="button"
                data-timeline-element-id={element.id}
                data-timeline-element-type={element.type}
                data-timeline-scene-id={sceneId}
                data-start-ms={startMs}
                data-duration-ms={durationMs}
                aria-label={
                  `Seleccionar en línea de tiempo: ${element.name}, ` +
                  `Escena ${sceneIndex + 1}`
                }
                aria-pressed={selected}
                title={
                  description +
                  (element.locked ? ' · Bloqueado' : '') +
                  (!element.visible ? ' · Oculto' : '')
                }
                disabled={selectionDisabled}
                onClick={() => onSelectLayer(sceneId, element.id)}
                onKeyDown={(event) => {
                  if (
                    event.key === 'ArrowLeft' ||
                    event.key === 'ArrowRight' ||
                    event.key === 'ArrowUp' ||
                    event.key === 'ArrowDown'
                  ) {
                    event.stopPropagation();
                  }
                }}
                className={`absolute inset-y-0 flex min-w-0 items-center gap-1 overflow-hidden rounded-sm px-1 text-left text-[0.625rem] leading-none ring-inset transition-colors hover:brightness-95 dark:hover:brightness-125 outline-none focus-visible:ring-2 focus-visible:ring-ring ${layerColors[element.type]} ${
                  selected ? 'ring-2 ring-primary' : 'ring-1 ring-border'
                } ${element.visible ? '' : 'opacity-50'}`}
                style={{
                  left: toPixels(startMs),
                  width: toPixels(durationMs),
                  paddingInline: toPixels(durationMs) < 12 ? 0 : undefined
                }}
              >
                <Icon aria-hidden="true" className="size-3 shrink-0" />

                <span className="min-w-0 flex-1 truncate">{element.name}</span>

                {!element.visible && (
                  <EyeOff aria-hidden="true" className="size-3 shrink-0" />
                )}

                {element.locked && (
                  <Lock aria-hidden="true" className="size-3 shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
