import { useEffect, useRef } from 'react';
import { Plus } from 'lucide-react';

import { Button } from '@/components/ui/button';

import type { EditorState } from '@/features/productions/editor-state';

interface EditorStructurePanelProps {
  state: EditorState;
  canAddContainer: boolean;
  onAddContainer: () => void;
  onSelectContainer: (id: string) => void;
}

export function EditorStructurePanel({
  state,
  canAddContainer,
  onAddContainer,
  onSelectContainer
}: EditorStructurePanelProps) {
  const { composition } = state;

  const isStatic = composition.mode === 'STATIC';

  const containers = isStatic ? composition.pages : composition.scenes;

  const containerListRef = useRef<HTMLDivElement>(null);

  const previousContainerCount = useRef(containers.length);

  const thumbnailScale = Math.min(
    76 / composition.canvas.width,
    42 / composition.canvas.height
  );

  useEffect(() => {
    const list = containerListRef.current;

    if (list && containers.length > previousContainerCount.current) {
      list.scrollLeft = Math.max(0, list.scrollWidth - list.clientWidth);
    }

    previousContainerCount.current = containers.length;
  }, [containers.length]);

  const containerLabel = isStatic
    ? containers.length === 1
      ? 'página'
      : 'páginas'
    : containers.length === 1
      ? 'escena'
      : 'escenas';

  return (
    <section
      aria-label={isStatic ? 'Páginas' : 'Escenas'}
      className="min-w-0 overflow-hidden rounded-xl border bg-card desktop:flex desktop:h-full desktop:min-h-0 desktop:flex-col desktop:rounded-none desktop:border-0 desktop:border-t desktop:bg-transparent"
    >
      <div className="flex min-w-0 flex-col gap-2 p-3 desktop:min-h-0 desktop:gap-1 desktop:px-2.5 desktop:py-1.5">
        <header className="flex shrink-0 items-center gap-2">
          <h2 className="text-[0.8125rem] font-semibold">
            {isStatic ? 'Páginas' : 'Escenas'}
          </h2>

          <span className="text-xs text-muted-foreground">
            {containers.length} {containerLabel}
          </span>
        </header>

        <div
          ref={containerListRef}
          role="group"
          aria-label={isStatic ? 'Lista de páginas' : 'Lista de escenas'}
          className="kinetik-editor-horizontal-scroll min-w-0 shrink-0 overflow-x-auto overflow-y-hidden"
        >
          <div className="flex w-max min-w-full items-center gap-2 px-0.5 pt-0.5 pb-2">
            {containers.map((container) => {
              const selected = container.id === state.activeContainerId;

              return (
                <button
                  key={container.id}
                  type="button"
                  aria-label={container.name}
                  aria-pressed={selected}
                  title={container.name}
                  onClick={() => onSelectContainer(container.id)}
                  className={`grid h-[5.5rem] w-28 shrink-0 grid-rows-[auto_minmax(0,1fr)_auto] items-center gap-0.5 rounded-md border bg-field-surface p-1.5 text-center text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring ${
                    selected ? 'workspace-selected' : 'hover:bg-muted'
                  }`}
                >
                  <span className="min-w-0 truncate font-medium">
                    {container.name}
                  </span>

                  <span
                    aria-hidden="true"
                    className="flex min-h-0 items-center justify-center"
                  >
                    <span
                      className="block shrink-0 rounded-sm border"
                      style={{
                        width: composition.canvas.width * thumbnailScale,
                        height: composition.canvas.height * thumbnailScale,
                        backgroundColor: composition.canvas.backgroundColor
                      }}
                    />
                  </span>

                  <span className="truncate text-[0.625rem] text-muted-foreground">
                    {'durationMs' in container
                      ? `${container.durationMs / 1000} s`
                      : `${container.layers.length} elementos`}
                  </span>
                </button>
              );
            })}

            <Button
              type="button"
              variant="outline"
              size="icon"
              className="size-9 shrink-0"
              aria-label={isStatic ? 'Agregar página' : 'Agregar escena'}
              title={isStatic ? 'Agregar página' : 'Agregar escena'}
              disabled={!canAddContainer}
              onClick={onAddContainer}
            >
              <Plus aria-hidden="true" className="size-4" />
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
