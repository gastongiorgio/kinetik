import { useRef } from 'react';

import type { CompositionDocument, MediaAsset } from '@kinetik/contracts';

import { CompositionVisualPreview } from './composition-visual-preview';
import { getCompositionCanvasStyle } from './composition-visual-layout';
import { EditorCanvasRulers } from './editor-canvas-rulers';
import { EditorSafeAreaGuides } from './editor-safe-area-guides';
import { EditorInsertionTools } from './editor-insertion-tools';

interface EditorPreviewCanvasProps {
  composition: CompositionDocument;
  activeContainerId: string;
  timeMs: number | null;
  zoom: number;
  assets: readonly MediaAsset[];
  safeAreaGuidesVisible: boolean;
  safeAreaShadingEnabled: boolean;
  rulersVisible: boolean;
}

function ignoreEditingAction() {
  return undefined;
}

export function EditorPreviewCanvas({
  composition,
  activeContainerId,
  timeMs,
  zoom,
  assets,
  safeAreaGuidesVisible,
  safeAreaShadingEnabled,
  rulersVisible
}: EditorPreviewCanvasProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);

  return (
    <section
      aria-label="Lienzo de previsualización"
      className="min-w-0 overflow-hidden rounded-xl border bg-canvas desktop:flex desktop:h-full desktop:min-h-0 desktop:flex-col desktop:rounded-none desktop:border-0"
    >
      <div className="flex min-w-0 flex-col sm:flex-row desktop:min-h-0 desktop:flex-1">
        <EditorInsertionTools
          canEdit={false}
          onAddElement={ignoreEditingAction}
        />

        <div className="relative flex min-w-0 flex-1 flex-col desktop:min-h-0">
          <div
            aria-hidden="true"
            className={`pointer-events-none relative min-h-14 min-w-0 shrink-0 py-1.5 ${
              rulersVisible ? 'mt-6 ml-6' : ''
            }`}
          />

          <div
            ref={stageRef}
            data-testid="composition-preview-stage"
            className={`kinetik-editor-scroll flex min-h-80 max-h-[36rem] min-w-0 overflow-auto overscroll-contain bg-canvas p-4 [container-type:inline-size] sm:p-6 desktop:p-2 desktop:min-h-0 desktop:max-h-none desktop:flex-1 desktop:[container-type:size] desktop:[--editor-stage-height:100cqh] ${
              rulersVisible ? 'ml-6' : ''
            }`}
          >
            <div
              ref={canvasRef}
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

              {safeAreaGuidesVisible && (
                <EditorSafeAreaGuides
                  canvas={composition.canvas}
                  margins={composition.safeArea.margins}
                  shadeMargins={safeAreaShadingEnabled}
                  rulersVisible={rulersVisible}
                  canEdit={false}
                  onChange={ignoreEditingAction}
                  onActiveGuideChange={ignoreEditingAction}
                />
              )}
            </div>
          </div>

          {rulersVisible && (
            <EditorCanvasRulers
              canvas={composition.canvas}
              canvasRef={canvasRef}
              stageRef={stageRef}
              visible={true}
              zoom={zoom}
              activeGuide={null}
            />
          )}
        </div>
      </div>
    </section>
  );
}
