import { useState } from 'react';

import { contextualMenuTriggerClassName } from '@/components/ui/contextual-menu-trigger';

import {
  evaluateSafeArea,
  resolveSafeAreaPolicy,
  suggestSafeAreaCorrection,
  type CompositionCanvas,
  type CompositionSafeArea,
  type CompositionSafeAreaPolicy,
  type CompositionTemporalElement,
  type CompositionTransform
} from '@kinetik/contracts';

import {
  Circle,
  Move,
  Ellipsis,
  Image,
  SlidersHorizontal,
  TriangleAlert,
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

import { createSafeAreaCorrectionUpdate } from './editor-safe-area-transform';

interface EditorContextToolbarProps {
  element: CompositionTemporalElement;
  canvas: CompositionCanvas;
  safeArea: CompositionSafeArea;
  safeAreaTransform: CompositionTransform;
  canActivateSafeArea: boolean;
  onActivateSafeArea: () => void;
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

const safeAreaOptions: readonly {
  value: CompositionSafeAreaPolicy | 'INHERIT';
  label: string;
}[] = [
  {
    value: 'INHERIT',
    label: 'Usar regla general'
  },
  {
    value: 'ENFORCE',
    label: 'Respetar los márgenes'
  },
  {
    value: 'WARN',
    label: 'Advertir si excede los límites'
  },
  {
    value: 'FREE',
    label: 'Posicionamiento libre'
  }
];

export function EditorContextToolbar({
  element,
  canvas,
  safeArea,
  safeAreaTransform,
  canActivateSafeArea,
  onActivateSafeArea,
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
  const [correctionFailed, setCorrectionFailed] = useState(false);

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

  const safeAreaPolicy = resolveSafeAreaPolicy(
    element.type,
    element.safeAreaPolicy,
    safeArea.defaultPolicy
  );

  const selectedPolicy = element.safeAreaPolicy ?? 'INHERIT';

  const appliedPolicyLabel = safeAreaOptions.find(
    (option) => option.value === safeAreaPolicy
  )?.label;

  const safeAreaEvaluation = evaluateSafeArea({
    canvas,
    safeArea,
    transform: safeAreaTransform,
    policy: safeAreaPolicy
  });

  const safeAreaMessage =
    !element.visible || element.opacity <= 0
      ? null
      : safeAreaEvaluation.status === 'CONFLICT'
        ? 'El elemento es demasiado grande para entrar en la zona segura. Reducí su tamaño o cambiá la opción de zona segura.'
        : safeAreaEvaluation.status === 'WARNING'
          ? 'El elemento está fuera de los márgenes. Podría quedar parcialmente oculto al publicarlo.'
          : safeAreaEvaluation.status === 'ADJUSTABLE'
            ? 'Ajustá la posición del elemento para respetar la zona segura.'
            : null;

  const safeAreaCorrection =
    safeAreaMessage &&
    canEdit &&
    canActivateSafeArea &&
    !element.locked &&
    !editingText
      ? suggestSafeAreaCorrection({
          canvas,
          safeArea,
          transform: safeAreaTransform,
          policy: safeAreaPolicy
        })
      : null;

  function correctSafeArea() {
    if (!safeAreaCorrection) {
      return;
    }

    const changes = createSafeAreaCorrectionUpdate(canvas, safeArea, element);

    setCorrectionFailed(!changes || !onUpdateElement(changes));
  }

  const warningColor =
    safeAreaEvaluation.status === 'WARNING'
      ? 'text-amber-600 dark:text-amber-400'
      : 'text-destructive';

  const hasMargins = Object.values(safeArea.margins).some(
    (margin) => margin > 0
  );

  return (
    <div className="pointer-events-none relative flex min-w-0 max-w-full justify-center px-2">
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

        <Popover.Root
          key={element.id}
          modal={false}
          onOpenChange={() => setCorrectionFailed(false)}
        >
          <Popover.Trigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Más opciones del elemento"
              title={safeAreaMessage ?? 'Más opciones del elemento'}
              className={`${contextualMenuTriggerClassName} relative`}
            >
              <Ellipsis aria-hidden="true" />

              {safeAreaMessage && (
                <span
                  aria-hidden="true"
                  data-testid="contextual-safe-area-warning"
                  className={`pointer-events-none absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-card ${warningColor}`}
                >
                  <TriangleAlert className="size-3" />
                </span>
              )}
            </Button>
          </Popover.Trigger>

          <Popover.Portal>
            <Popover.Content
              aria-label="Acciones del elemento"
              side="bottom"
              align="end"
              sideOffset={8}
              collisionPadding={12}
              className="kinetik-editor-scroll z-50 max-h-(--radix-popover-content-available-height) w-64 max-w-[calc(100vw-24px)] overflow-y-auto rounded-lg border bg-card p-1.5 text-card-foreground shadow-xl outline-none"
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

              <div className="my-1 border-t" />

              <div
                data-testid="contextual-safe-area-controls"
                className="space-y-2 px-2 py-1.5"
              >
                <p className="text-xs font-medium">Zona segura</p>

                {!safeArea.enabled ? (
                  <div className="space-y-2">
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      La zona segura está desactivada.
                    </p>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!canActivateSafeArea}
                      className="h-auto w-full whitespace-normal"
                      onClick={onActivateSafeArea}
                    >
                      Activar para toda la producción
                    </Button>
                  </div>
                ) : (
                  <>
                    <fieldset
                      aria-label="Zona segura del elemento"
                      disabled={!canEdit || element.locked}
                      className="space-y-0.5 disabled:opacity-60"
                    >
                      {safeAreaOptions.map((option) => (
                        <label
                          key={option.value}
                          className="flex min-h-7 cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 text-xs hover:bg-muted"
                        >
                          <input
                            type="radio"
                            name="editor-element-safe-area-policy"
                            value={option.value}
                            checked={selectedPolicy === option.value}
                            className="size-3.5 shrink-0 accent-primary"
                            onChange={() => {
                              if (
                                !canEdit ||
                                element.locked ||
                                option.value === selectedPolicy
                              ) {
                                return;
                              }

                              setCorrectionFailed(false);

                              onUpdateElement({
                                type: element.type,
                                safeAreaPolicy:
                                  option.value === 'INHERIT'
                                    ? null
                                    : option.value
                              });
                            }}
                          />

                          <span>{option.label}</span>
                        </label>
                      ))}
                    </fieldset>

                    {selectedPolicy === 'INHERIT' && (
                      <p
                        data-testid="effective-safe-area-policy"
                        className="text-[0.6875rem] leading-relaxed text-muted-foreground"
                      >
                        Regla aplicada: {appliedPolicyLabel}
                      </p>
                    )}

                    {!hasMargins && (
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        Los márgenes están en 0. Ajustalos desde Configurar zona
                        segura, en la barra superior.
                      </p>
                    )}

                    {safeAreaMessage && (
                      <div
                        role="status"
                        data-testid="element-safe-area-diagnostic"
                        className={`flex items-start gap-1.5 rounded-md border bg-muted/40 p-2 text-xs leading-relaxed ${warningColor}`}
                      >
                        <TriangleAlert
                          aria-hidden="true"
                          className="mt-0.5 size-3.5 shrink-0"
                        />

                        <span>{safeAreaMessage}</span>
                      </div>
                    )}

                    {safeAreaCorrection && (
                      <div className="space-y-1.5">
                        {element.type === 'TEXT' &&
                          safeAreaCorrection.scale < 1 && (
                            <p className="text-xs leading-relaxed text-muted-foreground">
                              También se ajustará el tamaño de letra.
                            </p>
                          )}

                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="w-full"
                          onClick={correctSafeArea}
                        >
                          Ajustar a los márgenes
                        </Button>

                        {correctionFailed && (
                          <p role="alert" className="text-xs text-destructive">
                            No se pudo ajustar el elemento sin conservar un
                            conflicto. Revisá su tamaño o contenido.
                          </p>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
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
