import { useState } from 'react';

import { Check, ChevronDown, Search } from 'lucide-react';

import { Popover } from 'radix-ui';

import { Button } from '@/components/ui/button';

import { localEditorFonts, systemEditorFonts } from './editor-font-catalog';

interface EditorFontPickerProps {
  value: string;
  disabled: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (family: string) => void;
}

interface FontOptionsProps {
  value: string;
  disabled: boolean;
  onSelect: (family: string) => void;
}

const availableFamilies = [
  ...localEditorFonts.map((font) => font.family),
  ...systemEditorFonts
].sort((first, second) => first.localeCompare(second, 'es'));

function FontOptions({ value, disabled, onSelect }: FontOptionsProps) {
  const [search, setSearch] = useState('');

  const families = availableFamilies.includes(value)
    ? availableFamilies
    : [value, ...availableFamilies];

  const normalizedSearch = search.trim().toLowerCase();

  const filtered = families.filter((family) =>
    family.toLowerCase().includes(normalizedSearch)
  );

  return (
    <div className="flex min-h-0 flex-col">
      <div className="shrink-0 border-b p-2">
        <label className="relative block">
          <span className="sr-only">Buscar tipografía</span>

          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
          />

          <input
            type="search"
            value={search}
            disabled={disabled}
            maxLength={100}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar tipografía..."
            className="h-8 w-full rounded-md border border-input bg-field-surface pr-2 pl-8 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
      </div>

      <div
        role="group"
        aria-label="Tipografías disponibles"
        className="kinetik-editor-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain p-1"
      >
        {filtered.length === 0 ? (
          <p className="px-2 py-4 text-center text-xs text-muted-foreground">
            No se encontraron tipografías.
          </p>
        ) : (
          filtered.map((family) => (
            <button
              key={family}
              type="button"
              disabled={disabled}
              aria-label={`Seleccionar tipografía: ${family}`}
              aria-pressed={value === family}
              title={family}
              onClick={() => onSelect(family)}
              className={`flex min-h-9 w-full items-center gap-2 rounded-md px-2 py-1.5 text-left outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring disabled:opacity-60 ${
                value === family ? 'bg-muted text-primary' : 'text-foreground'
              }`}
            >
              <span className="flex size-4 shrink-0 items-center justify-center">
                {value === family && (
                  <Check aria-hidden="true" className="size-3.5" />
                )}
              </span>

              <span
                className="min-w-0 flex-1 truncate text-[15px]"
                style={{
                  fontFamily: family,
                  fontWeight: 400,
                  fontStyle: 'normal',
                  fontSynthesis: 'none'
                }}
              >
                {family}
              </span>
            </button>
          ))
        )}
      </div>
    </div>
  );
}

export function EditorFontPicker({
  value,
  disabled,
  open,
  onOpenChange,
  onSelect
}: EditorFontPickerProps) {
  return (
    <Popover.Root modal={false} open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          aria-label="Tipografía"
          title={`Tipografía: ${value}`}
          className="w-32 min-w-0 justify-between gap-1 px-2 data-[state=open]:bg-muted"
        >
          <span className="min-w-0 flex-1 truncate text-left text-xs">
            {value}
          </span>

          <ChevronDown aria-hidden="true" className="size-3.5 shrink-0" />
        </Button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          aria-label="Elegir tipografía"
          side="bottom"
          align="start"
          sideOffset={8}
          collisionPadding={12}
          className="z-50 flex h-96 w-64 max-w-[calc(100vw-24px)] max-h-(--radix-popover-content-available-height) flex-col overflow-hidden rounded-xl border bg-card text-card-foreground shadow-xl outline-none"
        >
          <FontOptions value={value} disabled={disabled} onSelect={onSelect} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
