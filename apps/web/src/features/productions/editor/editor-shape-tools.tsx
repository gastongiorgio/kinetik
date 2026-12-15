import { useId, useState } from 'react';

import {
  Ban,
  Check,
  CornerUpRight,
  PaintBucket,
  Square,
  X
} from 'lucide-react';

import { Popover } from 'radix-ui';

import type { CompositionShapeElement } from '@kinetik/contracts';

import { Button } from '@/components/ui/button';
import { ColorPickerContent } from '@/components/ui/color-picker';

import type { ElementUpdate } from '../editor-element-update';

type ShapeUpdate = Extract<ElementUpdate, { type: 'SHAPE' }>;

type ShapeTool = 'fill' | 'stroke' | 'stroke-color' | 'corners';

interface EditorShapeToolsProps {
  element: CompositionShapeElement;
  canEdit: boolean;
  onUpdate: (changes: ElementUpdate) => boolean;
  onPreview: (changes: ElementUpdate | null) => void;
}

const popoverClass =
  'z-50 w-72 max-w-[calc(100vw-24px)] max-h-[var(--radix-popover-content-available-height)] space-y-3 overflow-y-auto overscroll-contain rounded-xl border bg-card p-3 text-card-foreground shadow-xl outline-none';

const formatter = new Intl.NumberFormat('es-AR', {
  maximumFractionDigits: 2,
  useGrouping: false
});

function ColorSwatch({ color }: { color: string | null }) {
  return (
    <span
      aria-hidden="true"
      className="flex size-4 shrink-0 items-center justify-center rounded-sm border border-border"
      style={{ backgroundColor: color ?? 'transparent' }}
    >
      {color === null && <Ban className="size-3 text-muted-foreground" />}
    </span>
  );
}

interface ShapeMeasureProps {
  label: string;
  value: number;
  minimum: number;
  maximum?: number;
  strictlyPositive?: boolean;
  canEdit: boolean;
  onChange: (value: number) => boolean;
}

function ShapeMeasure({
  label,
  value,
  minimum,
  maximum,
  strictlyPositive = false,
  canEdit,
  onChange
}: ShapeMeasureProps) {
  const errorId = useId();
  const inputId = useId();

  const [draft, setDraft] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);

  const formatted = formatter.format(value);

  function commit() {
    if (draft === null || !canEdit) {
      setDraft(null);
      return;
    }

    if (draft.trim() === formatted) {
      setDraft(null);
      setInvalid(false);
      return;
    }

    const normalized = draft.trim().replace(',', '.');
    const next = Number(normalized);

    if (
      !/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized) ||
      !Number.isFinite(next) ||
      next < minimum ||
      (strictlyPositive && next <= 0) ||
      (maximum !== undefined && next > maximum) ||
      !onChange(next)
    ) {
      setDraft(null);
      setInvalid(true);
      return;
    }

    setDraft(null);
    setInvalid(false);
  }

  return (
    <div className="space-y-1.5">
      <label htmlFor={inputId} className="text-xs text-muted-foreground">
        {label}
      </label>

      <div className="flex items-center gap-2">
        {maximum !== undefined && (
          <input
            type="range"
            min={minimum}
            max={maximum}
            step="any"
            value={value}
            disabled={!canEdit}
            aria-label={`Ajustar ${label.toLowerCase()}`}
            className="h-4 min-w-0 flex-1 cursor-pointer accent-primary"
            onChange={(event) => {
              if (onChange(Number(event.target.value))) {
                setDraft(null);
                setInvalid(false);
              }
            }}
          />
        )}

        <input
          id={inputId}
          type="text"
          inputMode="decimal"
          value={draft ?? formatted}
          disabled={!canEdit}
          aria-invalid={invalid}
          aria-describedby={invalid ? errorId : undefined}
          className="h-8 w-20 rounded-md border border-input bg-field-surface px-2 text-xs tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-destructive"
          onFocus={(event) => {
            setDraft(formatted);
            setInvalid(false);
            event.currentTarget.select();
          }}
          onChange={(event) => {
            setDraft(event.target.value);
            setInvalid(false);
          }}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              event.currentTarget.blur();
            }

            if (event.key === 'Escape') {
              event.preventDefault();
              event.stopPropagation();
              setDraft(null);
              setInvalid(false);
            }
          }}
        />

        <span className="text-xs text-muted-foreground">px</span>
      </div>

      {invalid && (
        <p id={errorId} role="alert" className="text-xs text-destructive">
          Valor fuera del rango permitido.
        </p>
      )}
    </div>
  );
}

export function EditorShapeTools({
  element,
  canEdit,
  onUpdate,
  onPreview
}: EditorShapeToolsProps) {
  const [tool, setTool] = useState<ShapeTool | null>(null);

  const [previousElementId, setPreviousElementId] = useState(element.id);

  if (previousElementId !== element.id || (!canEdit && tool !== null)) {
    setPreviousElementId(element.id);
    setTool(null);
  }

  const properties = element.properties;
  const stroke = properties.stroke;

  const maximumRadius =
    Math.min(element.transform.width, element.transform.height) / 2;

  function update(changes: NonNullable<ShapeUpdate['properties']>): boolean {
    if (!canEdit) {
      return false;
    }

    return onUpdate({
      type: 'SHAPE',
      properties: changes
    });
  }

  function preview(changes: NonNullable<ShapeUpdate['properties']> | null) {
    onPreview(changes ? { type: 'SHAPE', properties: changes } : null);
  }

  function closeTool() {
    onPreview(null);
    setTool(null);
  }

  function changeOpen(name: 'fill' | 'stroke' | 'corners', open: boolean) {
    if (open && !canEdit) {
      return;
    }

    onPreview(null);

    setTool((current) => {
      if (open) {
        return name;
      }

      if (
        current === name ||
        (name === 'stroke' && current === 'stroke-color')
      ) {
        return null;
      }

      return current;
    });
  }

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-1">
      <Popover.Root
        modal={false}
        open={canEdit && tool === 'fill'}
        onOpenChange={(open) => changeOpen('fill', open)}
      >
        <Popover.Trigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!canEdit}
            aria-label="Color de relleno"
            title="Cambiar el color de relleno de la forma"
            className="data-[state=open]:bg-muted"
          >
            <ColorSwatch color={properties.fillColor} />
            Color
          </Button>
        </Popover.Trigger>

        <Popover.Portal>
          <Popover.Content
            aria-label="Color de relleno"
            side="bottom"
            align="center"
            sideOffset={8}
            collisionPadding={12}
            className={popoverClass}
          >
            <ColorPickerContent
              value={properties.fillColor ?? '#FFFFFF'}
              label="Color de relleno"
              onPreview={(color) => {
                preview(
                  color === null
                    ? null
                    : {
                        fillColor: color
                      }
                );
              }}
              onConfirm={(color) => {
                if (update({ fillColor: color })) {
                  closeTool();
                }
              }}
              onCancel={closeTool}
            />

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full justify-start"
              disabled={properties.fillColor === null}
              title="Dejar el interior de la forma transparente"
              onClick={() => {
                if (update({ fillColor: null })) {
                  closeTool();
                }
              }}
            >
              <Ban aria-hidden="true" />
              Sin relleno
            </Button>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>

      <Popover.Root
        modal={false}
        open={canEdit && (tool === 'stroke' || tool === 'stroke-color')}
        onOpenChange={(open) => changeOpen('stroke', open)}
      >
        <Popover.Trigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!canEdit}
            aria-label="Trazo"
            title="Cambiar el contorno de la forma"
            className="data-[state=open]:bg-muted"
          >
            <Square aria-hidden="true" />
            Trazo
          </Button>
        </Popover.Trigger>

        <Popover.Portal>
          <Popover.Content
            aria-label="Trazo de la forma"
            side="bottom"
            align="center"
            sideOffset={8}
            collisionPadding={12}
            className={popoverClass}
          >
            {tool === 'stroke-color' && stroke ? (
              <ColorPickerContent
                value={stroke.color}
                label="Color del trazo"
                onPreview={(color) => {
                  preview(
                    color === null
                      ? null
                      : {
                          stroke: { ...stroke, color }
                        }
                  );
                }}
                onConfirm={(color) => {
                  if (
                    update({
                      stroke: { ...stroke, color }
                    })
                  ) {
                    onPreview(null);
                    setTool('stroke');
                  }
                }}
                onCancel={() => {
                  onPreview(null);
                  setTool('stroke');
                }}
              />
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold">Trazo</h3>

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label="Cerrar trazo"
                    title="Cerrar trazo"
                    onClick={closeTool}
                  >
                    <X aria-hidden="true" />
                  </Button>
                </div>

                {stroke ? (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="w-full justify-start"
                      aria-label="Cambiar color del trazo"
                      title="Cambiar color del trazo"
                      onClick={() => setTool('stroke-color')}
                    >
                      <ColorSwatch color={stroke.color} />
                      Color del trazo
                    </Button>

                    <ShapeMeasure
                      label="Grosor del trazo"
                      value={stroke.width}
                      minimum={0}
                      strictlyPositive
                      canEdit={canEdit}
                      onChange={(width) =>
                        update({
                          stroke: { ...stroke, width }
                        })
                      }
                    />

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="w-full justify-start"
                      onClick={() => update({ stroke: null })}
                    >
                      <Ban aria-hidden="true" />
                      Quitar trazo
                    </Button>
                  </>
                ) : (
                  <>
                    <p className="text-xs text-muted-foreground">
                      Esta forma no tiene contorno.
                    </p>

                    <Button
                      type="button"
                      size="sm"
                      className="w-full"
                      onClick={() =>
                        update({
                          stroke: {
                            color: '#000000',
                            width: 4
                          }
                        })
                      }
                    >
                      <PaintBucket aria-hidden="true" />
                      Agregar trazo
                    </Button>
                  </>
                )}
              </>
            )}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>

      {properties.shape === 'RECTANGLE' && (
        <Popover.Root
          modal={false}
          open={canEdit && tool === 'corners'}
          onOpenChange={(open) => changeOpen('corners', open)}
        >
          <Popover.Trigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={!canEdit}
              aria-label="Esquinas"
              title="Redondear las esquinas del rectángulo"
              className="data-[state=open]:bg-muted"
            >
              <CornerUpRight aria-hidden="true" />
              Esquinas
            </Button>
          </Popover.Trigger>

          <Popover.Portal>
            <Popover.Content
              aria-label="Redondear esquinas"
              side="bottom"
              align="center"
              sideOffset={8}
              collisionPadding={12}
              className={popoverClass}
            >
              <h3 className="text-xs font-semibold">Redondear esquinas</h3>

              <ShapeMeasure
                label="Redondeo"
                value={properties.cornerRadius}
                minimum={0}
                maximum={maximumRadius}
                canEdit={canEdit}
                onChange={(cornerRadius) => update({ cornerRadius })}
              />

              <p className="text-xs text-muted-foreground">
                0 px conserva las esquinas rectas.
              </p>

              <div className="flex justify-end">
                <Button type="button" size="sm" onClick={closeTool}>
                  <Check aria-hidden="true" />
                  Listo
                </Button>
              </div>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      )}
    </div>
  );
}
