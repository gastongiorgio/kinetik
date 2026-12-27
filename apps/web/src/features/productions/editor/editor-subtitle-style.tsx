import { useState } from 'react';
import type {
  CompositionSubtitleTrack,
  TemporalCompositionDocument
} from '@kinetik/contracts';
import { EditorFontPicker } from './fonts/editor-font-picker';
import { localEditorFonts } from './fonts/editor-font-catalog';
import { CompositionTextContent } from './composition-element-content';

const field =
  'h-8 w-full rounded-md border border-input bg-field-surface px-2 text-xs';
function variants(family: string, italic: boolean) {
  const font = localEditorFonts.find((f) => f.family === family);
  return font ? (italic ? font.italicWeights : font.normalWeights) : [400, 700];
}
export function EditorSubtitleStyle({
  doc,
  style,
  sample,

  onChange
}: {
  doc: TemporalCompositionDocument;
  style: CompositionSubtitleTrack['style'];
  sample: string;
  onChange: (next: CompositionSubtitleTrack['style']) => void;
}) {
  const [size, setSize] = useState<string>();
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const { textStyle: text, transform } = style;
  const update = (patch: Partial<typeof text>) =>
    onChange({ ...style, textStyle: { ...text, ...patch } });
  const italic = text.fontStyle === 'ITALIC';
  const weights = variants(text.fontFamily, italic);
  function changeFont(family: string, wantsItalic: boolean) {
    const useItalic = wantsItalic && variants(family, true).length > 0;
    const available = variants(family, useItalic);
    update({
      fontFamily: family,
      fontStyle: useItalic ? 'ITALIC' : 'NORMAL',
      fontWeight: available.reduce(
        (a, b) =>
          Math.abs(b - text.fontWeight) < Math.abs(a - text.fontWeight) ? b : a,
        available[0] ?? 400
      )
    });
  }
  const space = Math.max(0, doc.canvas.height - transform.height);
  const positions = [
    Math.round(space * 0.15),
    Math.round(space * 0.5),
    Math.round(space * 0.82)
  ];
  return (
    <details onToggle={(event) => setExpanded(event.currentTarget.open)}>
      <summary className="cursor-pointer py-1 text-sm font-medium">
        Estilo de subtítulos
      </summary>
      {expanded && (
        <div className="mt-2 space-y-2 text-xs">
          <div
            aria-hidden="true"
            className="rounded-md px-2 py-3 @container max-h-28 overflow-auto"
            style={{
              backgroundColor:
                text.color.toLowerCase() ===
                doc.canvas.backgroundColor.toLowerCase()
                  ? text.color.toLowerCase() === '#ffffff'
                    ? '#161b25'
                    : '#ffffff'
                  : doc.canvas.backgroundColor
            }}
          >
            <CompositionTextContent
              canvasWidth={transform.width}
              properties={{ ...text, text: sample }}
            />
          </div>
          <div className="grid grid-cols-[1fr_auto] items-end gap-2">
            <div className="col-span-2 [&>button]:w-full">
              <EditorFontPicker
                value={text.fontFamily}
                disabled={false}
                open={open}
                onOpenChange={setOpen}
                onSelect={(family) => changeFont(family, italic)}
              />
            </div>{' '}
            <label className="min-w-20 flex-1">
              Tamaño (px)
              <input
                type="number"
                min="0.01"
                step="any"
                required
                className={field}
                value={size ?? text.fontSize}
                onBlur={() => setSize(undefined)}
                onChange={(e) => {
                  setSize(e.target.value);
                  if (e.target.validity.valid)
                    update({ fontSize: e.target.valueAsNumber });
                }}
              />
            </label>
            <label>
              Color
              <input
                className="block h-8 w-10 cursor-pointer"
                type="color"
                value={text.color.slice(0, 7)}
                onChange={(e) =>
                  update({ color: e.target.value.toUpperCase() })
                }
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              className="rounded border p-2 font-bold aria-pressed:bg-primary aria-pressed:text-primary-foreground disabled:opacity-50"
              aria-pressed={text.fontWeight >= 700}
              disabled={new Set(weights).size < 2 || Math.max(...weights) < 700}
              onClick={() =>
                update({
                  fontWeight:
                    text.fontWeight >= 700
                      ? Math.min(...weights)
                      : Math.max(...weights)
                })
              }
            >
              Negrita
            </button>
            <button
              type="button"
              className="rounded border p-2 italic aria-pressed:bg-primary aria-pressed:text-primary-foreground disabled:opacity-50"
              aria-pressed={italic}
              disabled={!italic && !variants(text.fontFamily, true).length}
              onClick={() => changeFont(text.fontFamily, !italic)}
            >
              Cursiva
            </button>
            <select
              aria-label="Alineación"
              className={field + ' col-span-2'}
              value={text.alignment}
              onChange={(e) =>
                update({ alignment: e.target.value as typeof text.alignment })
              }
            >
              <option value="LEFT">Izquierda</option>
              <option value="CENTER">Centro</option>
              <option value="RIGHT">Derecha</option>
            </select>
          </div>
          <label className="flex items-center gap-2">
            Posición
            <select
              className={field}
              value={transform.y}
              onChange={(e) =>
                onChange({
                  ...style,
                  transform: { ...transform, y: Number(e.target.value) }
                })
              }
            >
              {!positions.includes(transform.y) && (
                <option value={transform.y}>Actual</option>
              )}
              {positions.map((y, i) => (
                <option key={i} value={y}>
                  {['Arriba', 'Centro', 'Abajo'][i]}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
    </details>
  );
}
