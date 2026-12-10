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

export function EditorStructurePanel({
  state,
  onSelectContainer,
  onSelectElement
}: EditorStructurePanelProps) {
  const { composition } = state;

  const isStatic = composition.mode === 'STATIC';

  const containers = isStatic ? composition.pages : composition.scenes;

  const activeContainer = getActiveContainer(state);

  return (
    <section
      aria-label={isStatic ? 'Páginas' : 'Escenas'}
      className="min-w-0 overflow-hidden rounded-xl border bg-card desktop:flex desktop:h-full desktop:min-h-0 desktop:flex-col desktop:rounded-none desktop:border-0 desktop:border-t desktop:bg-transparent"
    >
      <header className="flex shrink-0 items-center justify-between gap-3 px-3 py-2 desktop:py-1.5">
        <h2 className="text-[0.8125rem] font-semibold">
          {isStatic ? 'Páginas' : 'Escenas'}
        </h2>

        <span className="text-xs text-muted-foreground">
          {containers.length}{' '}
          {isStatic
            ? containers.length === 1
              ? 'página'
              : 'páginas'
            : containers.length === 1
              ? 'escena'
              : 'escenas'}
        </span>
      </header>

      <div className="flex flex-col gap-4 p-3 desktop:grid desktop:min-h-0 desktop:min-w-0 desktop:flex-1 desktop:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] desktop:gap-2 desktop:overflow-auto desktop:px-2 desktop:py-1.5">
        <div className="flex min-w-0 gap-2 overflow-x-auto pb-2 desktop:min-h-0 desktop:items-start desktop:pb-1">
          {containers.map((container) => {
            const selected = container.id === state.activeContainerId;

            return (
              <button
                key={container.id}
                type="button"
                aria-label={container.name}
                aria-pressed={selected}
                onClick={() => onSelectContainer(container.id)}
                className={`flex w-28 shrink-0 flex-col items-center gap-2 rounded-lg border bg-field-surface p-2 text-xs transition-colors desktop:grid desktop:min-h-12 desktop:w-29 desktop:grid-cols-[1.75rem_minmax(0,1fr)] desktop:grid-rows-2 desktop:gap-x-1.5 desktop:gap-y-0.5 desktop:p-1.5 desktop:text-left desktop:text-[0.6875rem] focus-visible:outline-2 focus-visible:outline-ring ${
                  selected ? 'workspace-selected' : 'hover:bg-muted'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="block h-12 max-w-full rounded-sm border desktop:row-span-2 desktop:h-8 desktop:justify-self-center"
                  style={{
                    aspectRatio: `${composition.canvas.width} / ${composition.canvas.height}`,
                    backgroundColor: composition.canvas.backgroundColor
                  }}
                />

                <span className="w-full truncate font-medium">
                  {container.name}
                </span>

                <span className="text-muted-foreground desktop:text-[0.625rem]">
                  {'durationMs' in container
                    ? `${container.durationMs / 1000} s`
                    : `${container.layers.length} elementos`}
                </span>
              </button>
            );
          })}
        </div>

        <div className="min-w-0 space-y-2 border-t pt-3 desktop:min-h-0 desktop:overflow-auto desktop:border-t-0 desktop:border-l desktop:pt-0 desktop:pl-2.5">
          <h3 className="text-xs font-medium">
            Elementos de {activeContainer.name}
          </h3>

          {activeContainer.layers.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No hay elementos en esta composición.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {[...activeContainer.layers].reverse().map(({ element }) => (
                <Button
                  key={element.id}
                  type="button"
                  size="sm"
                  variant={
                    state.selectedElementId === element.id
                      ? 'default'
                      : 'outline'
                  }
                  aria-pressed={state.selectedElementId === element.id}
                  onClick={() => onSelectElement(element.id)}
                >
                  {element.name}
                  {!element.visible && ' (oculto)'}
                </Button>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
