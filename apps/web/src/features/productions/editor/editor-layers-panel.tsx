import { useId, useState } from 'react';
import { ChevronDown, Layers } from 'lucide-react';

import { EditorLayerRow } from './editor-layer-row';

import type { ElementUpdate } from '../editor-element-update';

import {
  getActiveContainer,
  getContainerPositionLabel,
  type EditorState
} from '@/features/productions/editor-state';

interface EditorLayersPanelProps {
  state: EditorState;
  canEdit: boolean;
  onUpdateElement: (elementId: string, changes: ElementUpdate) => boolean;
  onSelectElement: (id: string) => void;
}

export function EditorLayersPanel({
  state,
  canEdit,
  onUpdateElement,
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
    <section
      aria-label="Capas"
      className="min-w-0 space-y-1.5 border-t pt-2 desktop:flex desktop:min-h-0 desktop:flex-1 desktop:flex-col desktop:gap-1.5 desktop:space-y-0"
    >
      <button
        type="button"
        aria-label="Capas"
        aria-expanded={expanded}
        aria-controls={contentId}
        onClick={() => setExpanded((current) => !current)}
        className="flex w-full shrink-0 items-center gap-2 rounded-md px-1 py-1 text-left text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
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

      <div
        id={contentId}
        hidden={!expanded}
        className={
          expanded
            ? 'desktop:flex desktop:min-h-0 desktop:flex-1 desktop:flex-col'
            : undefined
        }
      >
        {expanded && (
          <div className="min-w-0 space-y-1.5 desktop:flex desktop:min-h-0 desktop:flex-1 desktop:flex-col desktop:gap-1.5 desktop:space-y-0">
            <h3
              title={`Elementos de ${positionLabel}`}
              className="shrink-0 truncate text-xs text-muted-foreground"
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
                className="kinetik-editor-scroll flex min-w-0 flex-col gap-1 desktop:min-h-0 desktop:flex-1 desktop:overflow-y-auto desktop:overscroll-contain"
              >
                {[...activeContainer.layers].reverse().map(({ element }) => (
                  <EditorLayerRow
                    key={element.id}
                    element={element}
                    selected={state.selectedElementId === element.id}
                    canEdit={canEdit}
                    onSelect={() => onSelectElement(element.id)}
                    onUpdate={(changes) => onUpdateElement(element.id, changes)}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
