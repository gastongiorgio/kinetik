import { Image, Square, Type, Video } from 'lucide-react';

import { Button } from '@/components/ui/button';

import {
  getActiveContainer,
  type EditorState
} from '@/features/productions/editor-state';

interface EditorStructurePanelProps {
  state: EditorState;
  onSelectContainer: (id: string) => void;
  onSelectElement: (id: string) => void;
}

const elementIcons = {
  TEXT: Type,
  IMAGE: Image,
  VIDEO: Video,
  SHAPE: Square
};

export function EditorStructurePanel({
  state,
  onSelectContainer,
  onSelectElement
}: EditorStructurePanelProps) {
  const { composition } = state;

  const isStatic = composition.mode === 'STATIC';

  const containers = isStatic ? composition.pages : composition.scenes;

  const activeContainer = getActiveContainer(state);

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
      <div className="flex min-w-0 flex-col gap-3 p-3 desktop:grid desktop:min-h-0 desktop:flex-1 desktop:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] desktop:gap-0 desktop:p-0">
        <div className="flex min-w-0 flex-col gap-2 desktop:min-h-0 desktop:gap-1 desktop:px-2.5 desktop:py-1.5">
          <header className="flex shrink-0 items-center gap-2">
            <h2 className="text-[0.8125rem] font-semibold">
              {isStatic ? 'Páginas' : 'Escenas'}
            </h2>

            <span className="text-xs text-muted-foreground">
              {containers.length} {containerLabel}
            </span>
          </header>

          <div
            role="group"
            aria-label={isStatic ? 'Lista de páginas' : 'Lista de escenas'}
            className="flex min-w-0 gap-1.5 overflow-x-auto pb-1 desktop:min-h-0 desktop:flex-1 desktop:items-start"
          >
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
                  className={`grid w-28 min-h-11 shrink-0 grid-cols-[1.5rem_minmax(0,1fr)] grid-rows-2 items-center gap-x-1.5 gap-y-0.5 rounded-md border bg-field-surface p-1.5 text-left text-xs transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
                    selected ? 'workspace-selected' : 'hover:bg-muted'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="row-span-2 flex h-8 w-6 items-center justify-center"
                  >
                    <span
                      className="block h-7 max-w-full rounded-sm border"
                      style={{
                        aspectRatio: `${composition.canvas.width} / ${composition.canvas.height}`,
                        backgroundColor: composition.canvas.backgroundColor
                      }}
                    />
                  </span>

                  <span className="min-w-0 truncate font-medium">
                    {container.name}
                  </span>

                  <span className="truncate text-[0.625rem] text-muted-foreground">
                    {'durationMs' in container
                      ? `${container.durationMs / 1000} s`
                      : `${container.layers.length} elementos`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-2 border-t pt-3 desktop:min-h-0 desktop:gap-1 desktop:border-t-0 desktop:border-l desktop:px-2.5 desktop:py-1.5">
          <h3
            title={`Elementos de ${activeContainer.name}`}
            className="shrink-0 truncate text-[0.8125rem] font-semibold"
          >
            Elementos de {activeContainer.name}
          </h3>

          {activeContainer.layers.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No hay elementos en esta composición.
            </p>
          ) : (
            <div
              role="group"
              aria-label={`Elementos de ${activeContainer.name}`}
              className="flex min-w-0 items-start gap-1.5 overflow-x-auto pb-1 desktop:min-h-0 desktop:flex-1"
            >
              {[...activeContainer.layers].reverse().map(({ element }) => {
                const Icon = elementIcons[element.type];

                const name =
                  element.name + (element.visible ? '' : ' (oculto)');

                return (
                  <Button
                    key={element.id}
                    type="button"
                    size="sm"
                    variant={
                      state.selectedElementId === element.id
                        ? 'default'
                        : 'outline'
                    }
                    aria-label={name}
                    aria-pressed={state.selectedElementId === element.id}
                    title={name}
                    className="max-w-44 shrink-0 justify-start gap-1.5"
                    onClick={() => onSelectElement(element.id)}
                  >
                    <Icon aria-hidden="true" className="size-3.5" />

                    <span className="min-w-0 truncate">{name}</span>
                  </Button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
