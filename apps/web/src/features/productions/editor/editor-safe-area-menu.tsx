import { useState } from 'react';

import { Frame } from 'lucide-react';
import { Popover } from 'radix-ui';

import {
  compositionSafeAreaPolicySchema,
  type CompositionCanvas,
  type ContentType,
  type CompositionSafeArea
} from '@kinetik/contracts';

import { Button } from '@/components/ui/button';

import { EditorSafeAreaPanel } from './editor-safe-area-panel';

interface EditorSafeAreaMenuProps {
  canvas: CompositionCanvas;
  contentType: ContentType;
  safeArea: CompositionSafeArea;
  guidesVisible: boolean;
  shadingEnabled: boolean;
  onChangeShading: (enabled: boolean) => void;
  canEdit: boolean;
  onChange: (safeArea: CompositionSafeArea) => void;
  onResetOverrides: () => void;
}

export function EditorSafeAreaMenu({
  canvas,
  contentType,
  safeArea,
  guidesVisible,
  shadingEnabled,
  onChangeShading,
  canEdit,
  onChange,
  onResetOverrides
}: EditorSafeAreaMenuProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  function changeDefaultPolicy(value: string) {
    if (!canEdit) {
      return;
    }

    const next = { ...safeArea };

    if (value === 'BY_TYPE') {
      delete next.defaultPolicy;
    } else {
      const parsed = compositionSafeAreaPolicySchema.safeParse(value);

      if (!parsed.success) {
        return;
      }

      next.defaultPolicy = parsed.data;
    }

    setConfirmReset(false);
    onChange(next);
  }

  return (
    <Popover.Root
      modal={false}
      onOpenChange={(open) => {
        if (!open) {
          setConfirmReset(false);
        }
      }}
    >
      <Popover.Trigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Configurar zona segura"
          title="Configurar zona segura"
          className={
            safeArea.enabled
              ? 'bg-primary/15 text-primary'
              : 'text-muted-foreground'
          }
        >
          <Frame aria-hidden="true" className="size-4" />
        </Button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          aria-label="Configuración general de zona segura"
          onEscapeKeyDown={(event) => {
            if (
              event.target instanceof HTMLInputElement &&
              event.target.inputMode === 'decimal'
            ) {
              event.preventDefault();
            }
          }}
          align="end"
          side="bottom"
          sideOffset={8}
          collisionPadding={12}
          className="kinetik-editor-scroll z-50 max-h-(--radix-popover-content-available-height) w-72 max-w-[calc(100vw-24px)] overflow-y-auto rounded-lg border bg-card p-3 text-card-foreground shadow-xl outline-none"
        >
          <EditorSafeAreaPanel
            canvas={canvas}
            contentType={contentType}
            safeArea={safeArea}
            canEdit={canEdit}
            guidesVisible={guidesVisible}
            onChange={onChange}
          >
            <div className="space-y-2 border-b pb-2">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={guidesVisible && shadingEnabled}
                  className="size-3.5 accent-primary"
                  onChange={(event) => onChangeShading(event.target.checked)}
                />

                <span>Sombrear márgenes</span>
              </label>

              <label className="block space-y-1">
                <span className="font-medium">Regla general</span>

                <select
                  aria-label="Regla general de zona segura"
                  value={safeArea.defaultPolicy ?? 'BY_TYPE'}
                  disabled={!canEdit}
                  className="h-8 w-full rounded-md border border-input bg-field-surface px-2 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
                  onChange={(event) => changeDefaultPolicy(event.target.value)}
                >
                  <option value="BY_TYPE">Según el tipo de elemento</option>
                  <option value="ENFORCE">Respetar los márgenes</option>
                  <option value="WARN">Advertir si excede los límites</option>
                  <option value="FREE">Posicionamiento libre</option>
                </select>
              </label>

              <p className="text-[0.6875rem] leading-relaxed text-muted-foreground">
                Se aplica a los elementos que utilizan la regla general. Podés
                establecer excepciones individuales.
              </p>

              {!confirmReset ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!canEdit}
                  className="h-auto w-full whitespace-normal"
                  onClick={() => setConfirmReset(true)}
                >
                  Aplicar regla general a todos
                </Button>
              ) : (
                <div className="space-y-2 rounded-md border bg-muted/40 p-2">
                  <p className="text-xs leading-relaxed">
                    Se eliminarán las excepciones individuales de toda la
                    producción, excepto las de los elementos bloqueados.
                  </p>

                  <div className="flex justify-end gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setConfirmReset(false)}
                    >
                      Cancelar
                    </Button>

                    <Button
                      type="button"
                      size="sm"
                      disabled={!canEdit}
                      onClick={() => {
                        if (!canEdit) {
                          return;
                        }

                        onResetOverrides();
                        setConfirmReset(false);
                      }}
                    >
                      Confirmar
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </EditorSafeAreaPanel>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
