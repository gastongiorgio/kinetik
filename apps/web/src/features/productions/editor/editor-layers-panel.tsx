import { useId, useState } from 'react';
import { ChevronDown, Image, Layers, Square, Type, Video } from 'lucide-react';

import { Button } from '@/components/ui/button';

import {
  getActiveContainer,
  getContainerPositionLabel,
  type EditorState
} from '@/features/productions/editor-state';

interface EditorLayersPanelProps {
  state: EditorState;
  onSelectElement: (id: string) => void;
}

const elementIcons = {
  TEXT: Type,
  IMAGE: Image,
  VIDEO: Video,
  SHAPE: Square
};

export function EditorLayersPanel({
  state,
  onSelectElement
}: EditorLayersPanelProps) {
  const [expanded, setExpanded] = useState(true);

  const contentId = useId();

  const activeContainer = getActiveContainer(state);

  const containers =
    state.composition.mode === 'STATIC'
      ? state.composition.pages
      : state.composition.scenes;

  const positionLabel = getContainerPositionLabel(
    state.composition.mode,
    containers.findIndex((container) => container.id === activeContainer.id)
  );

  return (
    <section aria-label="Capas" className="min-w-0 space-y-2 border-t pt-3">
      <button
        type="button"
        aria-label="Capas"
        aria-expanded={expanded}
        aria-controls={contentId}
        onClick={() => setExpanded((current) => !current)}
        className="flex w-full items-center gap-2 rounded-md px-1 py-1.5 text-left text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
      >
        <Layers aria-hidden="true" className="size-4 shrink-0" />

        <span>Capas</span>

        <span className="text-xs text-muted-foreground" aria-hidden="true">
          {activeContainer.layers.length}
        </span>

        <ChevronDown
          aria-hidden="true"
          className={`ml-auto size-4 shrink-0 text-muted-foreground transition-transform ${
            expanded ? '' : '-rotate-90'
          }`}
        />
      </button>

      <div id={contentId} hidden={!expanded}>
        {expanded && (
          <div className="min-w-0 space-y-2">
            <h3
              title={`Elementos de ${positionLabel}`}
              className="truncate text-xs text-muted-foreground"
            >
              Elementos de {positionLabel}
            </h3>

            {activeContainer.layers.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No hay elementos en esta composición.
              </p>
            ) : (
              <div
                role="group"
                aria-label={`Elementos de ${positionLabel}`}
                className="flex min-w-0 flex-col gap-1"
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
                      className="w-full min-w-0 justify-start gap-2"
                      onClick={() => onSelectElement(element.id)}
                    >
                      <Icon aria-hidden="true" className="size-3.5 shrink-0" />

                      <span className="min-w-0 truncate">{name}</span>
                    </Button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
