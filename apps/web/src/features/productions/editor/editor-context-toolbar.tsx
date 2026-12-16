import { contextualMenuTriggerClassName } from '@/components/ui/contextual-menu-trigger';

import type { CompositionTemporalElement } from '@kinetik/contracts';

import {
  Circle,
  Move,
  Ellipsis,
  Image,
  SlidersHorizontal,
  Square,
  Type,
  Video,
  X
} from 'lucide-react';

import { Popover } from 'radix-ui';

import { Button } from '@/components/ui/button';

import { EditorOpacityControl } from './editor-opacity-control';
import { EditorShapeTools } from './editor-shape-tools';
import { EditorTextTools } from './editor-text-tools';
import { EditorMediaTools } from './editor-media-tools';

import type { ElementUpdate } from '../editor-element-update';

interface EditorContextToolbarProps {
  element: CompositionTemporalElement;
  canEdit: boolean;
  editingText: boolean;
  onEditText: () => void;
  onUpdateElement: (changes: ElementUpdate) => boolean;
  onPreviewElement: (changes: ElementUpdate | null) => void;
  propertiesOpen: boolean;
  positionOpen: boolean;
  onTogglePosition: () => void;
  onToggleProperties: () => void;
  onClearSelection: () => void;
}

export function EditorContextToolbar({
  element,
  canEdit,
  editingText,
  onEditText,
  onUpdateElement,
  onPreviewElement,
  propertiesOpen,
  positionOpen,
  onTogglePosition,
  onToggleProperties,
  onClearSelection
}: EditorContextToolbarProps) {
  const appearance =
    element.type === 'SHAPE'
      ? element.properties.shape === 'ELLIPSE'
        ? { icon: Circle, label: 'Elipse' }
        : { icon: Square, label: 'Rectángulo' }
      : {
          TEXT: { icon: Type, label: 'Texto' },
          IMAGE: { icon: Image, label: 'Imagen' },
          VIDEO: { icon: Video, label: 'Video' }
        }[element.type];

  const Icon = appearance.icon;

  return (
    <div className="pointer-events-none absolute inset-x-0 top-2 z-20 flex min-w-0 justify-center px-2">
      <div
        role="group"
        aria-label="Herramientas del elemento seleccionado"
        className="pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-0.5 rounded-lg border bg-card p-1 shadow-md"
      >
        <span className="inline-flex items-center gap-1 px-1.5 text-xs font-medium text-muted-foreground">
          <Icon aria-hidden="true" className="size-4" />

          {appearance.label}
        </span>

        <span aria-hidden="true" className="h-5 w-px bg-border" />

        {element.type === 'SHAPE' && (
          <>
            <EditorShapeTools
              element={element}
              canEdit={canEdit}
              onUpdate={onUpdateElement}
              onPreview={onPreviewElement}
            />

            <span aria-hidden="true" className="h-5 w-px bg-border" />
          </>
        )}

        {element.type === 'TEXT' && (
          <>
            <EditorTextTools
              element={element}
              canEdit={canEdit}
              editing={editingText}
              onEdit={onEditText}

              onUpdate={onUpdateElement}
              onPreview={onPreviewElement}
            />

            <span aria-hidden="true" className="h-5 w-px bg-border" />
          </>
        )}

        {(element.type === 'IMAGE' || element.type === 'VIDEO') && (
          <>
            <EditorMediaTools
              element={element}
              canEdit={canEdit}
              onUpdate={onUpdateElement}
            />

            <span aria-hidden="true" className="h-5 w-px bg-border" />
          </>
        )}

        <EditorOpacityControl
          elementId={element.id}
          opacity={element.opacity}
          canEdit={canEdit}
          onChange={(opacity) =>
            onUpdateElement({
              type: element.type,
              opacity
            })
          }
        />

        <span aria-hidden="true" className="h-5 w-px bg-border" />

        <Button
          type="button"
          variant={positionOpen ? 'secondary' : 'ghost'}
          size="sm"
          title="Modificar la posición, el tamaño y la rotación del elemento"
          aria-controls="editor-position-panel"
          aria-pressed={positionOpen}
          onClick={onTogglePosition}
        >
          <Move aria-hidden="true" />
          Posición
        </Button>

        <span aria-hidden="true" className="h-5 w-px bg-border" />

        <Popover.Root key={element.id} modal={false}>
          <Popover.Trigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Más opciones del elemento"
              title="Más opciones del elemento"
              className={contextualMenuTriggerClassName}
            >
              <Ellipsis aria-hidden="true" />
            </Button>
          </Popover.Trigger>

          <Popover.Portal>
            <Popover.Content
              aria-label="Acciones del elemento"
              side="bottom"
              align="end"
              sideOffset={8}
              collisionPadding={12}
              className="z-50 w-56 max-w-[calc(100vw-24px)] rounded-lg border bg-card p-1.5 text-card-foreground shadow-xl outline-none"
            >
              <Popover.Close asChild>
                <Button
                  type="button"
                  variant={propertiesOpen ? 'secondary' : 'ghost'}
                  size="sm"
                  aria-controls="editor-selection-details"
                  aria-pressed={propertiesOpen}
                  className="w-full justify-start"
                  onClick={onToggleProperties}
                >
                  <SlidersHorizontal aria-hidden="true" />
                  Propiedades del elemento
                </Button>
              </Popover.Close>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>

        <span aria-hidden="true" className="h-5 w-px bg-border" />

        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Quitar selección de elemento"
          title="Quitar selección de elemento"
          onClick={onClearSelection}
        >
          <X aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
