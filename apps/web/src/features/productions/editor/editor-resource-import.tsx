import { useState } from 'react';

import type { MediaAsset } from '@kinetik/contracts';

import { LoaderCircle, Plus, X } from 'lucide-react';

import { Popover } from 'radix-ui';

import { Button } from '@/components/ui/button';

import { ResourceImportForm } from '@/features/resources/components/resource-import-form';

import { useAddProductionResources } from '@/features/resources/hooks/use-resources';

import { getResourceErrorMessage } from '@/features/resources/resource-presentation';

interface EditorResourceImportProps {
  projectId: string;
  productionId: string;
  disabled: boolean;
}

export function EditorResourceImport({
  projectId,
  productionId,
  disabled
}: EditorResourceImportProps) {
  const [open, setOpen] = useState(false);

  const [importing, setImporting] = useState(false);

  const [importedAsset, setImportedAsset] = useState<MediaAsset | null>(null);

  const addition = useAddProductionResources(productionId);

  const busy = importing || addition.isPending;

  function changeOpen(nextOpen: boolean) {
    if (busy) {
      return;
    }

    if (nextOpen) {
      setImportedAsset(null);
      addition.reset();
    }

    setOpen(nextOpen);
  }

  async function attachResource(asset: MediaAsset) {
    try {
      await addition.mutateAsync({
        assetIds: [asset.id]
      });

      setOpen(false);
      setImportedAsset(null);
    } catch {
      // El archivo importado se conserva para reintentar
      // la incorporación sin volver a subirlo.
    }
  }

  function handleImported(asset: MediaAsset) {
    setImportedAsset(asset);

    void attachResource(asset);
  }

  return (
    <Popover.Root open={open} onOpenChange={changeOpen} modal={true}>
      <Popover.Trigger asChild>
        <Button type="button" size="sm" disabled={disabled} className="flex-1">
          <Plus aria-hidden="true" />
          Importar
        </Button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          aria-label="Importar recurso"
          side="right"
          align="start"
          sideOffset={10}
          collisionPadding={12}
          className="z-50 flex w-100 max-w-[calc(100vw-24px)] max-h-(--radix-popover-content-available-height) flex-col overflow-hidden rounded-xl border bg-card text-card-foreground shadow-xl outline-none"
          onEscapeKeyDown={(event) => {
            if (busy) {
              event.preventDefault();
            }
          }}
          onInteractOutside={(event) => {
            if (busy) {
              event.preventDefault();
            }
          }}
        >
          <header className="flex shrink-0 items-start justify-between gap-2 border-b p-3">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold">Importar recurso</h2>
            </div>

            <Popover.Close asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Cerrar importación"
                disabled={busy}
              >
                <X aria-hidden="true" />
              </Button>
            </Popover.Close>
          </header>

          <div className="kinetik-editor-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">
            {importedAsset ? (
              <div className="space-y-3">
                <p className="text-sm font-medium wrap-break-word">
                  {importedAsset.name}
                </p>

                {addition.isError ? (
                  <>
                    <p className="text-sm text-muted-foreground">
                      El archivo se importó correctamente y permanece disponible
                      en la biblioteca.
                    </p>

                    <p role="alert" className="text-sm text-destructive">
                      {getResourceErrorMessage(
                        addition.error,
                        'No se pudo agregar el recurso al panel.'
                      )}
                    </p>

                    <Button
                      type="button"
                      disabled={disabled || busy}
                      onClick={() => void attachResource(importedAsset)}
                    >
                      Reintentar incorporación
                    </Button>
                  </>
                ) : (
                  <p
                    role="status"
                    className="flex items-center gap-2 text-sm text-muted-foreground"
                  >
                    <LoaderCircle
                      aria-hidden="true"
                      className="size-4 motion-safe:animate-spin"
                    />
                    Agregando recurso al panel...
                  </p>
                )}
              </div>
            ) : (
              <ResourceImportForm
                projects={[]}
                projectsAvailable={false}
                editorContext={{
                  projectId,
                  productionId
                }}
                onImported={handleImported}
                onImportingChange={setImporting}
              />
            )}
          </div>

          <footer className="flex shrink-0 justify-end border-t p-3">
            <Popover.Close asChild>
              <Button type="button" size="sm" variant="outline" disabled={busy}>
                {importedAsset ? 'Cerrar' : 'Cancelar'}
              </Button>
            </Popover.Close>
          </footer>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
