import { useEffect, useRef } from 'react';

import type {
  CompositionDocument,
  CompositionFrame,
  MediaAsset
} from '@kinetik/contracts';

import { ChevronLeft, ChevronRight, Minimize } from 'lucide-react';

import { Button } from '@/components/ui/button';

import { CompositionVisualPreview } from './composition-visual-preview';

import {
  EditorPlaybackControls,
  type EditorPlaybackControlsProps
} from './editor-playback-controls';

interface EditorFullscreenPreviewProps {
  composition: CompositionDocument;
  activeContainerId: string;
  frame: CompositionFrame | null;
  assets: readonly MediaAsset[];
  playback: EditorPlaybackControlsProps;
  error: string | null;
  onSelectContainer: (id: string) => void;
  onExitFullscreen: () => void;
}

export function EditorFullscreenPreview({
  composition,
  activeContainerId,
  frame,
  assets,
  playback,
  error,
  onSelectContainer,
  onExitFullscreen
}: EditorFullscreenPreviewProps) {
  const exitButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    exitButtonRef.current?.focus();
  }, []);

  const { width, height } = composition.canvas;
  const aspectRatio = width / height;

  const pages = composition.mode === 'STATIC' ? composition.pages : [];

  const pageIndex = pages.findIndex((page) => page.id === activeContainerId);

  const previousPage = pages[pageIndex - 1];
  const nextPage = pages[pageIndex + 1];

  return (
    <section
      aria-label="Pantalla completa"
      className="flex h-full w-full min-w-0 flex-col overflow-hidden bg-black"
    >
      <div className="flex min-h-0 min-w-0 flex-1 items-center justify-center overflow-hidden [container-type:size]">
        <div
          className="relative shrink-0 overflow-hidden"
          style={{
            width: `min(100cqw, calc(100cqh * ${aspectRatio}))`,
            aspectRatio: `${width} / ${height}`
          }}
        >
          {composition.mode === 'STATIC' ? (
            <CompositionVisualPreview
              composition={composition}
              pageId={activeContainerId}
              assets={assets}
            />
          ) : frame !== null ? (
            <CompositionVisualPreview
              composition={composition}
              frame={frame}
              assets={assets}
              isPlaying={playback.isPlaying}
            />
          ) : null}
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="shrink-0 bg-card px-3 py-2 text-center text-xs text-destructive"
        >
          {error}
        </div>
      )}

      <footer className="grid shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 bg-card px-3 py-2 text-card-foreground">
        {composition.mode === 'TEMPORAL' ? (
          <EditorPlaybackControls {...playback} className="col-start-2" />
        ) : (
          <div
            role="group"
            aria-label="Navegación de páginas"
            className="col-start-2 flex items-center gap-3"
          >
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Página anterior"
              title="Página anterior"
              disabled={!previousPage}
              onClick={() => {
                if (previousPage) {
                  onSelectContainer(previousPage.id);
                }
              }}
            >
              <ChevronLeft aria-hidden="true" className="size-4" />
            </Button>

            <span className="whitespace-nowrap text-xs tabular-nums">
              {pageIndex + 1} / {pages.length}
            </span>

            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Página siguiente"
              title="Página siguiente"
              disabled={!nextPage}
              onClick={() => {
                if (nextPage) {
                  onSelectContainer(nextPage.id);
                }
              }}
            >
              <ChevronRight aria-hidden="true" className="size-4" />
            </Button>
          </div>
        )}

        <Button
          ref={exitButtonRef}
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Salir de pantalla completa"
          title="Salir de pantalla completa"
          className="col-start-3 justify-self-end text-muted-foreground hover:text-foreground"
          onClick={onExitFullscreen}
        >
          <Minimize aria-hidden="true" className="size-4" />
        </Button>
      </footer>
    </section>
  );
}
