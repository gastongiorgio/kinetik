import {
  getGlobalTimeMs,
  getSceneTimeRanges,
  type CompositionDocument,
  type MediaAsset
} from '@kinetik/contracts';

import { CompositionVisualPreview } from './composition-visual-preview';

import { getCompositionCanvasStyle } from './composition-visual-layout';

interface EditorPreviewCanvasProps {
  composition: CompositionDocument;
  activeContainerId: string;
  zoom: number;
  assets: readonly MediaAsset[];
}

export function EditorPreviewCanvas({
  composition,
  activeContainerId,
  zoom,
  assets
}: EditorPreviewCanvasProps) {
  const timeMs =
    composition.mode === 'TEMPORAL'
      ? getGlobalTimeMs(
          getSceneTimeRanges(composition.scenes),
          activeContainerId,
          0
        )
      : null;

  return (
    <section
      aria-label="Lienzo de previsualización"
      className="min-w-0 overflow-hidden rounded-xl border bg-canvas desktop:flex desktop:h-full desktop:min-h-0 desktop:flex-col desktop:rounded-none desktop:border-0"
    >
      <div className="kinetik-editor-scroll flex min-h-80 max-h-[36rem] min-w-0 overflow-auto overscroll-contain bg-canvas p-4 [container-type:inline-size] sm:p-6 desktop:p-2 desktop:min-h-0 desktop:max-h-none desktop:flex-1 desktop:[container-type:size] desktop:[--editor-stage-height:100cqh]">
        <div
          data-testid="composition-preview-canvas"
          className="workspace-preview relative isolate m-auto shrink-0 overflow-hidden"
          style={getCompositionCanvasStyle(composition.canvas, zoom)}
        >
          {composition.mode === 'STATIC' ? (
            <CompositionVisualPreview
              composition={composition}
              pageId={activeContainerId}
              assets={assets}
            />
          ) : timeMs !== null ? (
            <CompositionVisualPreview
              composition={composition}
              timeMs={timeMs}
              assets={assets}
            />
          ) : null}
        </div>
      </div>
    </section>
  );
}
