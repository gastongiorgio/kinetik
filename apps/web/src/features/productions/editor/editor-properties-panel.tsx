import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, Pencil, X } from 'lucide-react';

import {
  compositionCanvasSchema,
  compositionSafeAreaPolicySchema,
  evaluateSafeArea,
  resolveSafeAreaPolicy,
  type CompositionDocument,
  type CompositionSafeArea,
  type CompositionTemporalElement
} from '@kinetik/contracts';

import { ColorPicker } from '@/components/ui/color-picker';

import { EditorPositionPanel } from './editor-position-panel';
import { EditorSafeAreaPanel } from './editor-safe-area-panel';

import type { ElementUpdate } from '../editor-element-update';

interface EditorPropertiesPanelProps {
  children?: ReactNode;
  composition: CompositionDocument;
  selectedElement: CompositionTemporalElement | null;
  propertiesOpen: boolean;
  positionOpen: boolean;
  onUpdateElement: (changes: ElementUpdate) => boolean;
  onCloseProperties: () => void;
  canEdit: boolean;
  onResizeCanvas: (width: number, height: number) => void;
  onPreviewBackground: (color: string | null) => void;
  onChangeBackground: (color: string) => void;
  onChangeSafeArea: (safeArea: CompositionSafeArea) => void;
  safeAreaGuidesVisible: boolean;
}

const propertyNumberFormatter = new Intl.NumberFormat('es-AR', {
  maximumFractionDigits: 2,
  useGrouping: false
});

function formatPropertyNumber(value: number): string {
  return propertyNumberFormatter.format(Math.abs(value) < 0.005 ? 0 : value);
}

const canvasPresets = [
  {
    id: 'vertical',
    label: 'Vertical · 9:16',
    width: 1080,
    height: 1920
  },
  {
    id: 'portrait',
    label: 'Retrato · 4:5',
    width: 1080,
    height: 1350
  },
  {
    id: 'square',
    label: 'Cuadrado · 1:1',
    width: 1080,
    height: 1080
  },
  {
    id: 'horizontal',
    label: 'Horizontal · 16:9',
    width: 1920,
    height: 1080
  }
] as const;

const dimensionFieldClassName =
  'h-7 w-full min-w-0 rounded-md border border-input bg-field-surface px-2 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60';

type CanvasDimension = 'width' | 'height';

const canvasDimensions = [
  {
    id: 'width',
    label: 'Ancho (px)',
    action: 'ancho'
  },
  {
    id: 'height',
    label: 'Alto (px)',
    action: 'alto'
  }
] as const;

const dimensionButtonClassName =
  'inline-flex size-6 shrink-0 items-center justify-center rounded-control text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50';

function CanvasDimensionsForm({
  canvas,
  canEdit,
  onResize
}: {
  canvas: CompositionDocument['canvas'];
  canEdit: boolean;
  onResize: (width: number, height: number) => void;
}) {
  const [editing, setEditing] = useState<CanvasDimension | null>(null);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const widthButtonRef = useRef<HTMLButtonElement>(null);
  const heightButtonRef = useRef<HTMLButtonElement>(null);

  const restoreFocus = useRef<CanvasDimension | null>(null);

  const matchingPreset = canvasPresets.find(
    (item) => item.width === canvas.width && item.height === canvas.height
  );

  const preset = editing ? 'custom' : (matchingPreset?.id ?? 'custom');

  useEffect(() => {
    if (editing !== null) {
      inputRef.current?.focus();
      inputRef.current?.select();
      return;
    }

    const target = restoreFocus.current;

    if (target === null) {
      return;
    }

    restoreFocus.current = null;

    const button =
      target === 'width' ? widthButtonRef.current : heightButtonRef.current;

    button?.focus();
  }, [editing]);

  function beginEditing(dimension: CanvasDimension) {
    if (!canEdit) {
      return;
    }

    restoreFocus.current = null;
    setError(null);
    setDraft(String(canvas[dimension]));
    setEditing(dimension);
  }

  function closeEditing() {
    restoreFocus.current = editing;
    setError(null);
    setEditing(null);
  }

  function confirmDimension() {
    if (!canEdit || editing === null) {
      return;
    }

    const value = Number(draft);

    const result = compositionCanvasSchema.safeParse({
      ...canvas,
      [editing]: value
    });

    if (
      !/^\d+$/.test(draft.trim()) ||
      !Number.isSafeInteger(value) ||
      !result.success
    ) {
      setError('Ingresá dimensiones expresadas en números enteros positivos.');

      inputRef.current?.focus();
      return;
    }

    closeEditing();

    if (
      result.data.width !== canvas.width ||
      result.data.height !== canvas.height
    ) {
      onResize(result.data.width, result.data.height);
    }
  }

  function selectPreset(id: string) {
    if (!canEdit) {
      return;
    }

    if (id === 'custom') {
      beginEditing('width');
      return;
    }

    const selected = canvasPresets.find((item) => item.id === id);

    if (!selected) {
      return;
    }

    restoreFocus.current = null;
    setError(null);
    setEditing(null);

    if (selected.width !== canvas.width || selected.height !== canvas.height) {
      onResize(selected.width, selected.height);
    }
  }

  return (
    <div
      role="group"
      aria-label="Dimensiones de la composición"
      className="space-y-1.5"
    >
      <div className="space-y-0.5">
        <label
          htmlFor="editor-canvas-preset"
          className="text-xs text-muted-foreground"
        >
          Formato del lienzo
        </label>

        <select
          id="editor-canvas-preset"
          value={preset}
          disabled={!canEdit}
          onChange={(event) => selectPreset(event.target.value)}
          className={dimensionFieldClassName}
        >
          {canvasPresets.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}

          <option value="custom">Personalizado</option>
        </select>
      </div>

      <div
        className={
          editing === null
            ? 'grid grid-cols-2 gap-1.5'
            : 'grid grid-cols-1 gap-1.5'
        }
      >
        {canvasDimensions.map((dimension) => {
          const isEditing = editing === dimension.id;
          const labelId = `editor-canvas-${dimension.id}-label`;

          return (
            <div key={dimension.id} className="min-w-0 space-y-0.5">
              <p id={labelId} className="text-xs text-muted-foreground">
                {dimension.label}
              </p>

              {isEditing ? (
                <div className="flex min-w-0 items-center gap-1">
                  <input
                    ref={inputRef}
                    type="text"
                    inputMode="numeric"
                    aria-labelledby={labelId}
                    aria-invalid={Boolean(error)}
                    aria-describedby={
                      error ? 'editor-canvas-dimension-error' : undefined
                    }
                    disabled={!canEdit}
                    value={draft}
                    onChange={(event) => {
                      setDraft(event.target.value);
                      setError(null);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        event.stopPropagation();
                        confirmDimension();
                      } else if (event.key === 'Escape') {
                        event.preventDefault();
                        event.stopPropagation();
                        closeEditing();
                      }
                    }}
                    className={dimensionFieldClassName}
                  />

                  <button
                    type="button"
                    disabled={!canEdit}
                    aria-label={`Guardar ${dimension.action}`}
                    title={`Guardar ${dimension.action} (Enter)`}
                    onClickCapture={confirmDimension}
                    className={`${dimensionButtonClassName} text-success hover:text-success`}
                  >
                    <Check
                      aria-hidden="true"
                      className="pointer-events-none size-4"
                    />
                  </button>

                  <button
                    type="button"
                    aria-label={`Cancelar edición del ${dimension.action}`}
                    title="Cancelar (Escape)"
                    onClickCapture={closeEditing}
                    className={dimensionButtonClassName}
                  >
                    <X
                      aria-hidden="true"
                      className="pointer-events-none size-4"
                    />
                  </button>
                </div>
              ) : (
                <div className="flex min-w-0 items-center gap-1">
                  <span className="text-sm font-medium tabular-nums">
                    {canvas[dimension.id]}
                  </span>

                  <button
                    ref={
                      dimension.id === 'width'
                        ? widthButtonRef
                        : heightButtonRef
                    }
                    type="button"
                    disabled={!canEdit}
                    aria-label={`Editar ${dimension.action}`}
                    title={`Editar ${dimension.action}`}
                    onClickCapture={() => beginEditing(dimension.id)}
                    className={dimensionButtonClassName}
                  >
                    <Pencil
                      aria-hidden="true"
                      className="pointer-events-none size-3.5"
                    />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {error && (
        <p
          id="editor-canvas-dimension-error"
          role="alert"
          className="text-xs text-destructive"
        >
          {error}
        </p>
      )}

      {canEdit && (
        <p className="text-[0.6875rem] leading-snug text-muted-foreground">
          Los elementos no se ajustan al nuevo tamaño.
        </p>
      )}
    </div>
  );
}

function ElementSafeAreaPolicyField({
  composition,
  element,
  canEdit,
  onUpdate
}: {
  composition: CompositionDocument;
  element: CompositionTemporalElement;
  canEdit: boolean;
  onUpdate: (changes: ElementUpdate) => boolean;
}) {
  const policy = resolveSafeAreaPolicy(element.type, element.safeAreaPolicy);

  const evaluation = evaluateSafeArea({
    canvas: composition.canvas,
    safeArea: composition.safeArea,
    transform: element.transform,
    policy
  });

  const message =
    evaluation.status === 'WARNING'
      ? 'El elemento excede los límites de la zona segura.'
      : evaluation.status === 'ADJUSTABLE'
        ? 'El elemento debe regresar al interior de la zona segura.'
        : evaluation.status === 'CONFLICT'
          ? 'El elemento no cabe dentro de la zona segura con su tamaño y rotación actuales.'
          : null;

  return (
    <div className="space-y-1.5 border-t pt-2">
      <dt className="text-xs text-muted-foreground">
        Comportamiento de zona segura
      </dt>

      <dd className="space-y-1">
        <select
          aria-label="Comportamiento de zona segura"
          value={policy}
          disabled={!canEdit || element.locked}
          className={dimensionFieldClassName}
          onChange={(event) => {
            const result = compositionSafeAreaPolicySchema.safeParse(
              event.target.value
            );

            if (
              !canEdit ||
              element.locked ||
              !result.success ||
              result.data === policy
            ) {
              return;
            }

            onUpdate({
              type: element.type,
              safeAreaPolicy: result.data
            });
          }}
        >
          <option value="ENFORCE">Respetar zona segura</option>
          <option value="WARN">Advertir</option>
          <option value="FREE">Posicionamiento libre</option>
        </select>

        {!composition.safeArea.enabled && (
          <p className="text-[0.6875rem] leading-snug text-muted-foreground">
            La zona segura está desactivada.
          </p>
        )}

        {message && (
          <p
            data-testid="element-safe-area-diagnostic"
            className={`text-[0.6875rem] leading-snug ${
              evaluation.status === 'WARNING'
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-destructive'
            }`}
          >
            {message}
          </p>
        )}
      </dd>
    </div>
  );
}

export function EditorPropertiesPanel({
  children,
  composition,
  selectedElement,
  propertiesOpen,
  positionOpen,
  onUpdateElement,
  onCloseProperties,
  canEdit,
  onResizeCanvas,
  onPreviewBackground,
  onChangeBackground,
  onChangeSafeArea,
  safeAreaGuidesVisible
}: EditorPropertiesPanelProps) {
  const panelTitle = selectedElement
    ? {
        TEXT: 'Ajustes del texto',
        IMAGE: 'Ajustes de la imagen',
        VIDEO: 'Ajustes del video',
        SHAPE: 'Ajustes de la forma'
      }[selectedElement.type]
    : 'Ajustes del lienzo';

  return (
    <section
      aria-label="Propiedades de selección"
      className="min-w-0 overflow-hidden rounded-xl border bg-card desktop:flex desktop:h-full desktop:min-h-0 desktop:flex-col desktop:rounded-none desktop:border-0 desktop:border-l desktop:bg-transparent"
    >
      <header
        className={
          selectedElement && !propertiesOpen && !positionOpen
            ? 'sr-only'
            : 'flex shrink-0 items-center justify-between gap-2 px-3 py-1.5'
        }
      >
        <h2 className="text-[0.8125rem] font-semibold">
          {positionOpen ? 'Posición' : panelTitle}
        </h2>

        {selectedElement && (propertiesOpen || positionOpen) && (
          <button
            type="button"
            aria-label={
              positionOpen
                ? 'Cerrar panel de posición'
                : 'Cerrar propiedades del elemento'
            }
            title="Cerrar panel contextual"
            className="inline-flex size-6 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            onClick={onCloseProperties}
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        )}
      </header>

      <div
        data-testid="editor-properties-content"
        className={`space-y-1.5 p-3 desktop:min-h-0 desktop:flex-1 desktop:px-2.5 desktop:pt-1 desktop:pb-2 ${
          selectedElement
            ? 'desktop:flex desktop:flex-col desktop:gap-1.5 desktop:space-y-0 desktop:overflow-hidden'
            : 'kinetik-editor-scroll desktop:block desktop:overflow-y-auto desktop:overscroll-contain'
        }`}
      >
        <div
          id="editor-selection-details"
          hidden={Boolean(selectedElement && !propertiesOpen)}
          className={
            selectedElement
              ? 'kinetik-editor-scroll min-w-0 shrink-0 desktop:max-h-[45%] desktop:overflow-y-auto desktop:overscroll-contain'
              : 'min-w-0 shrink-0'
          }
        >
          {selectedElement ? (
            <dl className="space-y-1.5 text-xs leading-relaxed">
              <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-baseline gap-2">
                <dt className="text-muted-foreground">Nombre</dt>

                <dd className="min-w-0 font-medium wrap-break-word">
                  {selectedElement.name}
                </dd>
              </div>

              <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-baseline gap-2">
                <dt className="text-muted-foreground">Posición</dt>

                <dd className="min-w-0 wrap-break-word tabular-nums">
                  X: {formatPropertyNumber(selectedElement.transform.x)}, Y:{' '}
                  {formatPropertyNumber(selectedElement.transform.y)}
                </dd>
              </div>

              <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-baseline gap-2">
                <dt className="text-muted-foreground">Tamaño</dt>

                <dd className="min-w-0 wrap-break-word tabular-nums">
                  {formatPropertyNumber(selectedElement.transform.width)} ×{' '}
                  {formatPropertyNumber(selectedElement.transform.height)}
                </dd>
              </div>

              <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-baseline gap-2">
                <dt className="text-muted-foreground">Rotación</dt>

                <dd className="tabular-nums">
                  {formatPropertyNumber(selectedElement.transform.rotation)}°
                </dd>
              </div>

              <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-baseline gap-2">
                <dt className="text-muted-foreground">Opacidad</dt>

                <dd className="tabular-nums">
                  {formatPropertyNumber(selectedElement.opacity * 100)}%
                </dd>
              </div>

              <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-baseline gap-2">
                <dt className="text-muted-foreground">Visibilidad</dt>

                <dd>{selectedElement.visible ? 'Visible' : 'Oculto'}</dd>
              </div>

              <ElementSafeAreaPolicyField
                composition={composition}
                element={selectedElement}
                canEdit={canEdit}
                onUpdate={onUpdateElement}
              />
            </dl>
          ) : (
            <>
              <CanvasDimensionsForm
                canvas={composition.canvas}
                canEdit={canEdit}
                onResize={onResizeCanvas}
              />

              <dl className="mt-1.5 space-y-1 border-t pt-1.5 text-xs">
                <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-1 gap-y-0.5">
                  <dt className="text-xs text-muted-foreground">
                    Color de fondo
                  </dt>

                  <dd className="min-w-0">
                    <ColorPicker
                      key={canEdit ? 'editable' : 'readonly'}
                      label="Color de fondo"
                      compact
                      value={composition.canvas.backgroundColor}
                      disabled={!canEdit}
                      onPreview={onPreviewBackground}
                      onCommit={onChangeBackground}
                    />
                  </dd>
                </div>

                {composition.mode === 'TEMPORAL' && (
                  <div className="flex min-w-0 items-center justify-between gap-2">
                    <dt
                      title="Fotogramas por segundo"
                      className="text-xs text-muted-foreground"
                    >
                      Fotogramas
                    </dt>

                    <dd className="shrink-0 text-xs font-medium tabular-nums">
                      {composition.timing.fps} FPS
                    </dd>
                  </div>
                )}
              </dl>

              <EditorSafeAreaPanel
                canvas={composition.canvas}
                safeArea={composition.safeArea}
                canEdit={canEdit}
                onChange={onChangeSafeArea}
                guidesVisible={safeAreaGuidesVisible}
              />
            </>
          )}
        </div>

        <div
          id="editor-position-panel"
          hidden={!positionOpen}
          className="kinetik-editor-scroll min-w-0 shrink-0 desktop:max-h-[65%] desktop:overflow-y-auto desktop:overscroll-contain"
        >
          {selectedElement && positionOpen && (
            <EditorPositionPanel
              key={selectedElement.id}
              canvas={composition.canvas}
              element={selectedElement}
              canEdit={canEdit}
              onUpdate={onUpdateElement}
            />
          )}
        </div>

        {children}
      </div>
    </section>
  );
}
