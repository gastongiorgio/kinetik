import { useState } from 'react';
import { ColorPicker } from '@/components/ui/color-picker';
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
  disabled,
  onChange
}: {
  doc: TemporalCompositionDocument;
  style: CompositionSubtitleTrack['style'];
  sample: string;
  disabled: boolean;
  onChange: (next: CompositionSubtitleTrack['style']) => void;
}) {
  const [size, setSize] = useState<string>();
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [previewColor, setPreviewColor] = useState<string | null>(null);
  const { textStyle: text, transform } = style;
  const sampleColor = previewColor ?? text.color;
  const update = (patch: Partial<typeof text>) =>
    onChange({ ...style, textStyle: { ...text, ...patch } });
  const italic = text.fontStyle === 'ITALIC';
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
                sampleColor.toLowerCase() ===
                doc.canvas.backgroundColor.toLowerCase()
                  ? sampleColor.toLowerCase() === '#ffffff'
                    ? '#161b25'
                    : '#ffffff'
                  : doc.canvas.backgroundColor
            }}
          >
            <CompositionTextContent
              canvasWidth={transform.width}
              properties={{ ...text, color: sampleColor, text: sample }}
            />
          </div>
          <div className="grid grid-cols-[auto_minmax(0,1fr)] items-end gap-2">
            <div className="col-span-2 [&>button]:w-full">
              <EditorFontPicker
                value={text.fontFamily}
                disabled={disabled}
                open={open && !disabled}
                onOpenChange={setOpen}
                onSelect={(family) => {
                  if (!disabled) {
                    changeFont(family, italic);
                    setOpen(false);
                  }
                }}
              />
            </div>
            <label className="block">
              Tamaño (px)
              <input
                type="number"
                min="0.01"
                step="any"
                required
                className={field + ' block max-w-16'}
                value={size ?? text.fontSize}
                onBlur={() => setSize(undefined)}
                onChange={(e) => {
                  setSize(e.target.value);
                  if (e.target.validity.valid)
                    update({ fontSize: e.target.valueAsNumber });
                }}
              />
            </label>
            <div className="min-w-0 justify-self-end">
              <span className="block">Color</span>
              <div className="flex h-8 items-center">
                <ColorPicker
                  key={disabled ? 'readonly' : 'editable'}
                  label="Color de subtítulos"
                  compact
                  value={text.color}
                  disabled={disabled}
                  onPreview={setPreviewColor}
                  onCommit={(color) => update({ color })}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </details>
  );
}
