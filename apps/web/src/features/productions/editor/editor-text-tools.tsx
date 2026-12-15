import { useId, useLayoutEffect, useRef, useState } from 'react';

import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Bold,
  Italic,
  Pencil,
  Pilcrow
} from 'lucide-react';

import { Popover } from 'radix-ui';

import type { CompositionTextElement } from '@kinetik/contracts';

import { Button } from '@/components/ui/button';
import { ColorPickerContent } from '@/components/ui/color-picker';

import type { ElementUpdate } from '../editor-element-update';

import { localEditorFonts } from './fonts/editor-font-catalog';
import { EditorFontPicker } from './fonts/editor-font-picker';

import { isEditorFontReady, loadEditorFont } from './fonts/editor-font-loading';

type TextUpdate = Extract<ElementUpdate, { type: 'TEXT' }>;

type TextTool = 'font' | 'color' | 'alignment' | 'spacing';

interface EditorTextToolsProps {
  element: CompositionTextElement;
  canEdit: boolean;
  editing: boolean;
  onEdit: () => void;
  onUpdate: (changes: ElementUpdate) => boolean;
  onPreview: (changes: ElementUpdate | null) => void;
}

function closestWeight(weights: readonly number[], preferred: number): number {
  return weights.reduce(
    (closest, weight) =>
      Math.abs(weight - preferred) < Math.abs(closest - preferred)
        ? weight
        : closest,
    weights[0] ?? 400
  );
}

const horizontalOptions = [
  { value: 'LEFT', label: 'Izquierda', icon: AlignLeft },
  { value: 'CENTER', label: 'Centro', icon: AlignCenter },
  { value: 'RIGHT', label: 'Derecha', icon: AlignRight }
] as const;

const verticalOptions = [
  { value: 'TOP', label: 'Arriba', icon: ArrowUp },
  { value: 'MIDDLE', label: 'Medio', icon: AlignCenter },
  { value: 'BOTTOM', label: 'Abajo', icon: ArrowDown }
] as const;

const popoverClass =
  'z-50 w-72 max-w-[calc(100vw-24px)] max-h-[var(--radix-popover-content-available-height)] space-y-3 overflow-y-auto overscroll-contain rounded-xl border bg-card p-3 text-card-foreground shadow-xl outline-none';

const formatter = new Intl.NumberFormat('es-AR', {
  maximumFractionDigits: 2,
  useGrouping: false
});

interface TextNumberProps {
  label: string;
  value: number;
  disabled: boolean;
  positive?: boolean;
  compact?: boolean;
  onCommit: (value: number) => boolean;
}

function TextNumber({
  label,
  value,
  disabled,
  positive = false,
  compact = false,
  onCommit
}: TextNumberProps) {
  const errorId = useId();

  const [draft, setDraft] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);

  const formatted = formatter.format(value);

  function commit() {
    if (draft === null || disabled) {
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
      !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized) ||
      !Number.isFinite(next) ||
      (positive && next <= 0) ||
      !onCommit(next)
    ) {
      setDraft(null);
      setInvalid(true);
      return;
    }

    setDraft(null);
    setInvalid(false);
  }

  return (
    <div className={compact ? 'relative w-14 shrink-0' : 'min-w-0 space-y-1'}>
      {!compact && (
        <span className="block text-xs text-muted-foreground">{label}</span>
      )}

      <input
        type="text"
        inputMode="decimal"
        value={draft ?? formatted}
        disabled={disabled}
        aria-label={label}
        aria-invalid={invalid}
        aria-describedby={invalid ? errorId : undefined}
        title={invalid ? 'Valor no válido.' : label}
        className="h-8 w-full min-w-0 rounded-md border border-input bg-field-surface px-1.5 text-center text-xs tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-destructive disabled:opacity-60"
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

      {invalid && (
        <p
          id={errorId}
          role="alert"
          className={compact ? 'sr-only' : 'text-xs text-destructive'}
        >
          Valor no válido.
        </p>
      )}
    </div>
  );
}

export function EditorTextTools({
  element,
  canEdit,
  editing,
  onEdit,
  onUpdate,
  onPreview
}: EditorTextToolsProps) {
  const [tool, setTool] = useState<TextTool | null>(null);

  const [previousElementId, setPreviousElementId] = useState(element.id);

  if (previousElementId !== element.id || (!canEdit && tool !== null)) {
    setPreviousElementId(element.id);
    setTool(null);
  }

  const properties = element.properties;

  const [fontPending, setFontPending] = useState(false);
  const [fontError, setFontError] = useState(false);

  const fontRequest = useRef(0);

  const latest = useRef<{
    element: CompositionTextElement;
    canEdit: boolean;
    onUpdate: EditorTextToolsProps['onUpdate'];
  } | null>(null);

  useLayoutEffect(() => {
    latest.current = {
      element,
      canEdit,
      onUpdate
    };

    return () => {
      latest.current = null;
    };
  }, [element, canEdit, onUpdate]);

  const currentFont = localEditorFonts.find(
    (font) => font.family === properties.fontFamily
  );

  const bold = properties.fontWeight >= 700;
  const italic = properties.fontStyle === 'ITALIC';

  const nextWeight = bold ? 400 : 700;

  const currentWeights = currentFont
    ? italic
      ? currentFont.italicWeights
      : currentFont.normalWeights
    : undefined;

  const oppositeStyleWeights = currentFont
    ? italic
      ? currentFont.normalWeights
      : currentFont.italicWeights
    : undefined;

  const canToggleBold = !currentWeights || currentWeights.includes(nextWeight);

  const canToggleItalic =
    !oppositeStyleWeights ||
    oppositeStyleWeights.includes(properties.fontWeight);

  function update(changes: NonNullable<TextUpdate['properties']>): boolean {
    return (
      canEdit &&
      onUpdate({
        type: 'TEXT',
        properties: changes
      })
    );
  }

  async function updateTypography(
    changes: NonNullable<TextUpdate['properties']>,
    closePicker = false
  ) {
    if (!canEdit) {
      return;
    }

    const request = ++fontRequest.current;

    const next = {
      ...properties,
      ...changes
    };

    setFontError(false);

    if (!isEditorFontReady(next, next.text)) {
      setFontPending(true);

      const loaded = await loadEditorFont(next, next.text);

      if (request !== fontRequest.current || !latest.current) {
        return;
      }

      setFontPending(false);

      if (latest.current.element !== element || !latest.current.canEdit) {
        return;
      }

      if (!loaded) {
        setFontError(true);
        return;
      }
    }

    const current = latest.current;

    if (
      request !== fontRequest.current ||
      !current?.canEdit ||
      current.element !== element
    ) {
      return;
    }

    const updated = current.onUpdate({
      type: 'TEXT',
      properties: changes
    });

    if (updated && closePicker) {
      closeTool();
    }
  }

  function selectFont(fontFamily: string) {
    const font = localEditorFonts.find(
      (candidate) => candidate.family === fontFamily
    );

    if (!font) {
      void updateTypography({ fontFamily }, true);
      return;
    }

    const fontStyle =
      italic && font.italicWeights.length > 0 ? 'ITALIC' : 'NORMAL';

    const weights =
      fontStyle === 'ITALIC' ? font.italicWeights : font.normalWeights;

    const fontWeight = closestWeight(weights, properties.fontWeight);

    void updateTypography(
      {
        fontFamily,
        fontWeight,
        fontStyle
      },
      true
    );
  }

  function cancelFontRequest() {
    fontRequest.current++;
    setFontPending(false);
    setFontError(false);
  }
  function closeTool() {
    cancelFontRequest();
    onPreview(null);
    setTool(null);
  }

  function changeOpen(name: TextTool, open: boolean) {
    if (open && !canEdit) {
      return;
    }

    cancelFontRequest();
    onPreview(null);

    setTool((current) => (open ? name : current === name ? null : current));
  }

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-1">
      <Button
        type="button"
        variant={editing ? 'secondary' : 'ghost'}
        size="icon-sm"
        disabled={!canEdit || !element.visible}
        aria-label="Editar texto"
        aria-pressed={editing}
        title="Editar el contenido del texto. También podés hacer doble clic sobre él."
        onClick={() => {
          closeTool();
          onEdit();
        }}
      >
        <Pencil aria-hidden="true" />
      </Button>

      <span aria-hidden="true" className="h-5 w-px bg-border" />

      <EditorFontPicker
        value={properties.fontFamily}
        disabled={!canEdit || fontPending}
        open={canEdit && tool === 'font'}
        onOpenChange={(open) => changeOpen('font', open)}
        onSelect={selectFont}
      />

      {fontPending && (
        <span role="status" className="text-xs text-muted-foreground">
          Cargando tipografía...
        </span>
      )}

      {fontError && (
        <span role="alert" className="text-xs text-destructive">
          No se pudo cargar la tipografía.
        </span>
      )}

      <TextNumber
        key={element.id}
        label="Tamaño de letra (px)"
        value={properties.fontSize}
        disabled={!canEdit}
        positive
        compact
        onCommit={(fontSize) => update({ fontSize })}
      />

      <Button
        type="button"
        variant={bold ? 'secondary' : 'ghost'}
        size="icon-sm"
        disabled={!canEdit || fontPending || !canToggleBold}
        aria-label="Negrita"
        aria-pressed={bold}
        title={
          !canToggleBold
            ? 'Variante no disponible en esta tipografía'
            : bold
              ? 'Quitar negrita'
              : 'Aplicar negrita'
        }
        onClick={() => void updateTypography({ fontWeight: nextWeight })}
      >
        <Bold aria-hidden="true" />
      </Button>

      <Button
        type="button"
        variant={italic ? 'secondary' : 'ghost'}
        size="icon-sm"
        disabled={!canEdit || fontPending || !canToggleItalic}
        aria-label="Cursiva"
        aria-pressed={italic}
        title={
          !canToggleItalic
            ? 'Variante no disponible en esta tipografía'
            : italic
              ? 'Quitar cursiva'
              : 'Aplicar cursiva'
        }
        onClick={() =>
          void updateTypography({
            fontStyle: italic ? 'NORMAL' : 'ITALIC'
          })
        }
      >
        <Italic aria-hidden="true" />
      </Button>

      <Popover.Root
        modal={false}
        open={canEdit && tool === 'color'}
        onOpenChange={(open) => changeOpen('color', open)}
      >
        <Popover.Trigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!canEdit}
            aria-label="Color del texto"
            title="Cambiar el color del texto"
            className="data-[state=open]:bg-muted"
          >
            <span
              aria-hidden="true"
              className="size-4 shrink-0 rounded-sm border border-border"
              style={{ backgroundColor: properties.color }}
            />
            Color
          </Button>
        </Popover.Trigger>

        <Popover.Portal>
          <Popover.Content
            aria-label="Color del texto"
            side="bottom"
            align="center"
            sideOffset={8}
            collisionPadding={12}
            className={popoverClass}
          >
            <ColorPickerContent
              value={properties.color}
              label="Color del texto"
              onPreview={(color) =>
                onPreview(
                  color === null
                    ? null
                    : {
                        type: 'TEXT',
                        properties: { color }
                      }
                )
              }
              onConfirm={(color) => {
                if (update({ color })) {
                  closeTool();
                }
              }}
              onCancel={closeTool}
            />
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>

      <Popover.Root
        modal={false}
        open={canEdit && tool === 'alignment'}
        onOpenChange={(open) => changeOpen('alignment', open)}
      >
        <Popover.Trigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            disabled={!canEdit}
            aria-label="Alineación del texto"
            title="Alinear el texto dentro de su cuadro"
            className="data-[state=open]:bg-muted"
          >
            <AlignCenter aria-hidden="true" />
          </Button>
        </Popover.Trigger>

        <Popover.Portal>
          <Popover.Content
            aria-label="Alineación del texto"
            side="bottom"
            align="center"
            sideOffset={8}
            collisionPadding={12}
            className={popoverClass}
          >
            <h3 className="text-xs font-semibold">Alineación horizontal</h3>

            <div className="grid grid-cols-3 gap-1">
              {horizontalOptions.map((option) => {
                const Icon = option.icon;

                return (
                  <Button
                    key={option.value}
                    type="button"
                    size="xs"
                    variant={
                      properties.alignment === option.value
                        ? 'default'
                        : 'outline'
                    }
                    aria-pressed={properties.alignment === option.value}
                    disabled={!canEdit}
                    onClick={() => update({ alignment: option.value })}
                  >
                    <Icon aria-hidden="true" />
                    {option.label}
                  </Button>
                );
              })}
            </div>

            <h3 className="border-t pt-2 text-xs font-semibold">
              Alineación vertical
            </h3>

            <div className="grid grid-cols-3 gap-1">
              {verticalOptions.map((option) => {
                const Icon = option.icon;

                return (
                  <Button
                    key={option.value}
                    type="button"
                    size="xs"
                    variant={
                      properties.verticalAlignment === option.value
                        ? 'default'
                        : 'outline'
                    }
                    aria-pressed={properties.verticalAlignment === option.value}
                    disabled={!canEdit}
                    onClick={() =>
                      update({
                        verticalAlignment: option.value
                      })
                    }
                  >
                    <Icon aria-hidden="true" />
                    {option.label}
                  </Button>
                );
              })}
            </div>

            <p className="text-xs text-muted-foreground">
              Organiza el texto dentro de su cuadro sin moverlo.
            </p>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>

      <Popover.Root
        modal={false}
        open={canEdit && tool === 'spacing'}
        onOpenChange={(open) => changeOpen('spacing', open)}
      >
        <Popover.Trigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            disabled={!canEdit}
            aria-label="Espaciado del texto"
            title="Cambiar la separación entre líneas y letras"
            className="data-[state=open]:bg-muted"
          >
            <Pilcrow aria-hidden="true" />
          </Button>
        </Popover.Trigger>

        <Popover.Portal>
          <Popover.Content
            aria-label="Espaciado del texto"
            side="bottom"
            align="center"
            sideOffset={8}
            collisionPadding={12}
            className={popoverClass}
          >
            <h3 className="text-xs font-semibold">Espaciado del texto</h3>

            <TextNumber
              label="Interlineado"
              value={properties.lineHeight}
              disabled={!canEdit}
              positive
              onCommit={(lineHeight) => update({ lineHeight })}
            />

            <p className="text-xs text-muted-foreground">
              1 equivale a la altura de la letra.
            </p>

            <TextNumber
              label="Espacio entre letras (px)"
              value={properties.letterSpacing}
              disabled={!canEdit}
              onCommit={(letterSpacing) => update({ letterSpacing })}
            />

            <p className="text-xs text-muted-foreground">
              0 conserva la separación normal.
            </p>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
