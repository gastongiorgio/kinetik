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
      className="workspace-panel min-w-0 overflow-hidden rounded-xl border bg-card"
    >
      <header className="workspace-panel-header flex items-center justify-between gap-3 px-4 py-3">
        <h2 className="text-sm font-semibold">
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

      <div className="space-y-4 p-3">
        <div className="flex gap-2 overflow-x-auto pb-2">
          {containers.map((container) => {
            const selected = container.id === state.activeContainerId;

            return (
              <button
                key={container.id}
                type="button"
                aria-label={container.name}
                aria-pressed={selected}
                onClick={() => onSelectContainer(container.id)}
                className={`flex w-28 shrink-0 flex-col items-center gap-2 rounded-lg border bg-field-surface p-2 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
                  selected ? 'workspace-selected' : 'hover:bg-muted'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="block h-12 max-w-full rounded-sm border"
                  style={{
                    aspectRatio: `${composition.canvas.width} / ${composition.canvas.height}`,
                    backgroundColor: composition.canvas.backgroundColor
                  }}
                />

                <span className="w-full truncate font-medium">
                  {container.name}
                </span>

                <span className="text-muted-foreground">
                  {'durationMs' in container
                    ? `${container.durationMs / 1000} s`
                    : `${container.layers.length} elementos`}
                </span>
              </button>
            );
          })}
        </div>

        <div className="space-y-2 border-t pt-3">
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
