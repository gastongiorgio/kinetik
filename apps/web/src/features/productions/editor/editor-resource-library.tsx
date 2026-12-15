import { useState } from 'react';

import type {
  MediaAsset,
  MediaAssetScope,
  MediaType
} from '@kinetik/contracts';

import {
  Film,
  Image as ImageIcon,
  Library,
  LoaderCircle,
  Music,
  Search,
  X
} from 'lucide-react';

import { Dialog } from 'radix-ui';

import { Button } from '@/components/ui/button';

import { SelectableCard } from '@/components/ui/selectable-card';

import { useAddProductionResources } from '@/features/resources/hooks/use-resources';

import {
  getResourceErrorMessage,
  mediaTypeLabels,
  resourceFieldClassName
} from '@/features/resources/resource-presentation';

import { getMediaAssetContentUrl } from '@/lib/api/resources';

interface EditorResourceLibraryProps {
  productionId: string;
  assets: readonly MediaAsset[];
  selectedAssetIds: ReadonlySet<string>;
  disabled: boolean;
}

type TypeFilter = 'ALL' | MediaType;
type ScopeFilter = 'ALL' | MediaAssetScope['type'];

const typeFilters: {
  value: TypeFilter;
  label: string;
}[] = [
  { value: 'ALL', label: 'Todos los tipos' },
  { value: 'IMAGE', label: 'Imágenes' },
  { value: 'VIDEO', label: 'Videos' },
  { value: 'AUDIO', label: 'Audios' }
];

const scopeFilters: {
  value: ScopeFilter;
  label: string;
}[] = [
  { value: 'ALL', label: 'Todos los ámbitos' },
  { value: 'GLOBAL', label: 'Globales' },
  { value: 'PROJECT', label: 'Proyecto actual' },
  { value: 'PRODUCTION', label: 'Este contenido' }
];

const scopeLabels = {
  GLOBAL: 'Global',
  PROJECT: 'Proyecto',
  PRODUCTION: 'Este contenido'
} as const;

const resourceIcons = {
  IMAGE: ImageIcon,
  VIDEO: Film,
  AUDIO: Music
};

function LibraryThumbnail({ asset }: { asset: MediaAsset }) {
  const [failed, setFailed] = useState(false);

  const mediaType = asset.file.metadata.mediaType;
  const Icon = resourceIcons[mediaType];

  return (
    <div className="flex aspect-4/3 w-full items-center justify-center overflow-hidden rounded-md bg-canvas">
      {mediaType === 'IMAGE' && !failed ? (
        <img
          src={getMediaAssetContentUrl(asset.id)}
          alt=""
          loading="lazy"
          draggable={false}
          onError={() => setFailed(true)}
          className="pointer-events-none size-full object-contain"
        />
      ) : (
        <Icon aria-hidden="true" className="size-8 text-muted-foreground" />
      )}
    </div>
  );
}

export function EditorResourceLibrary({
  productionId,
  assets,
  selectedAssetIds,
  disabled
}: EditorResourceLibraryProps) {
  const [open, setOpen] = useState(false);

  const [search, setSearch] = useState('');

  const [typeFilter, setTypeFilter] = useState<TypeFilter>('ALL');

  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('ALL');

  const [chosenIds, setChosenIds] = useState<Set<string>>(() => new Set());

  const addition = useAddProductionResources(productionId);

  const availableAssets = assets.filter(
    (asset) => asset.file.availability === 'AVAILABLE'
  );

  const normalizedSearch = search.trim().toLowerCase();

  const filteredAssets = availableAssets.filter((asset) => {
    const matchesType =
      typeFilter === 'ALL' || asset.file.metadata.mediaType === typeFilter;

    const matchesScope =
      scopeFilter === 'ALL' || asset.scope.type === scopeFilter;

    const matchesSearch =
      asset.name.toLowerCase().includes(normalizedSearch) ||
      asset.file.originalFileName.toLowerCase().includes(normalizedSearch);

    return matchesType && matchesScope && matchesSearch;
  });

  const pendingIds = availableAssets
    .filter((asset) => {
      const id = asset.id.toLowerCase();

      return chosenIds.has(id) && !selectedAssetIds.has(id);
    })
    .map((asset) => asset.id);

  const interactionDisabled = disabled || addition.isPending;

  function changeOpen(nextOpen: boolean) {
    if (addition.isPending) {
      return;
    }

    if (nextOpen) {
      setSearch('');
      setTypeFilter('ALL');
      setScopeFilter('ALL');
      setChosenIds(new Set());
      addition.reset();
    }

    setOpen(nextOpen);
  }

  function toggleAsset(assetId: string) {
    const id = assetId.toLowerCase();

    if (interactionDisabled || selectedAssetIds.has(id)) {
      return;
    }

    setChosenIds((previous) => {
      const next = new Set(previous);

      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }

      return next;
    });
  }

  async function addSelectedResources() {
    if (interactionDisabled || pendingIds.length === 0) {
      return;
    }

    try {
      await addition.mutateAsync({
        assetIds: pendingIds
      });

      setChosenIds(new Set());
      setOpen(false);
    } catch {
      // The mutation retains the error for the dialog.
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={changeOpen}>
      <Dialog.Trigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          className="flex-1"
        >
          <Library aria-hidden="true" />
          Biblioteca
        </Button>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/35 backdrop-blur-sm" />

        <Dialog.Content
          className="fixed top-1/2 left-1/2 z-50 flex max-h-[85dvh] w-[calc(100%-2rem)] max-w-4xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border bg-card text-card-foreground shadow-2xl outline-none"
          onEscapeKeyDown={(event) => {
            if (addition.isPending) {
              event.preventDefault();
            }
          }}
          onPointerDownOutside={(event) => {
            if (addition.isPending) {
              event.preventDefault();
            }
          }}
        >
          <header className="flex shrink-0 items-start justify-between gap-3 border-b p-4">
            <div className="min-w-0">
              <Dialog.Title className="flex items-center gap-2 text-base font-semibold">
                <Library aria-hidden="true" className="size-4 text-primary" />
                Biblioteca de recursos
              </Dialog.Title>

              <Dialog.Description className="mt-1 text-xs text-muted-foreground">
                Elegí los recursos que querés utilizar en este contenido.
              </Dialog.Description>
            </div>

            <Dialog.Close asChild>
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label="Cerrar biblioteca"
                disabled={addition.isPending}
              >
                <X aria-hidden="true" />
              </Button>
            </Dialog.Close>
          </header>

          <div className="grid shrink-0 gap-2 border-b p-3 sm:grid-cols-[minmax(0,1fr)_10rem_10rem]">
            <label className="relative min-w-0">
              <span className="sr-only">Buscar en biblioteca</span>

              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              />

              <input
                type="search"
                value={search}
                maxLength={120}
                disabled={addition.isPending}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Nombre o archivo"
                className={`${resourceFieldClassName} pl-9`}
              />
            </label>

            <label className="min-w-0">
              <span className="sr-only">Tipo de recurso</span>

              <select
                value={typeFilter}
                disabled={addition.isPending}
                className={resourceFieldClassName}
                onChange={(event) => {
                  const option = typeFilters.find(
                    (item) => item.value === event.target.value
                  );

                  if (option) {
                    setTypeFilter(option.value);
                  }
                }}
              >
                {typeFilters.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="min-w-0">
              <span className="sr-only">Ámbito del recurso</span>

              <select
                value={scopeFilter}
                disabled={addition.isPending}
                className={resourceFieldClassName}
                onChange={(event) => {
                  const option = scopeFilters.find(
                    (item) => item.value === event.target.value
                  );

                  if (option) {
                    setScopeFilter(option.value);
                  }
                }}
              >
                {scopeFilters.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="kinetik-editor-scroll min-h-40 flex-1 overflow-y-auto overscroll-contain p-3">
            {filteredAssets.length === 0 ? (
              <div className="flex min-h-40 flex-col items-center justify-center gap-2 text-center">
                <Library
                  aria-hidden="true"
                  className="size-8 text-muted-foreground"
                />

                <p className="text-sm font-medium">
                  {availableAssets.length === 0
                    ? 'La biblioteca está vacía.'
                    : 'No se encontraron recursos.'}
                </p>

                <p className="text-xs text-muted-foreground">
                  {availableAssets.length === 0
                    ? 'Importá archivos multimedia para empezar.'
                    : 'Probá otra búsqueda o cambiá los filtros.'}
                </p>
              </div>
            ) : (
              <div
                role="group"
                aria-label="Recursos de la biblioteca"
                className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4"
              >
                {filteredAssets.map((asset) => {
                  const id = asset.id.toLowerCase();

                  const alreadyAdded = selectedAssetIds.has(id);

                  const chosen = chosenIds.has(id) && !alreadyAdded;

                  return (
                    <SelectableCard
                      key={asset.id}
                      label={
                        alreadyAdded
                          ? `${asset.name}: en el panel`
                          : `Seleccionar ${asset.name}`
                      }
                      selected={chosen || alreadyAdded}
                      disabled={interactionDisabled || alreadyAdded}
                      onSelect={() => toggleAsset(asset.id)}
                      selectionDescription={asset.name}
                      className="gap-1 p-2"
                    >
                      <LibraryThumbnail asset={asset} />

                      <div className="mt-2 min-w-0 space-y-1">
                        <p
                          title={asset.name}
                          className="truncate text-xs font-medium"
                        >
                          {asset.name}
                        </p>

                        <p className="truncate text-[11px] text-muted-foreground">
                          {mediaTypeLabels[asset.file.metadata.mediaType]}
                          {' · '}
                          {scopeLabels[asset.scope.type]}
                        </p>

                        {alreadyAdded && (
                          <p className="text-[11px] text-success">
                            En el panel
                          </p>
                        )}
                      </div>
                    </SelectableCard>
                  );
                })}
              </div>
            )}
          </div>

          {addition.isError && (
            <div
              role="alert"
              className="shrink-0 border-t border-destructive/20 px-4 py-2 text-xs text-destructive"
            >
              {getResourceErrorMessage(
                addition.error,
                'No se pudieron agregar los recursos. Volvé a intentarlo.'
              )}
            </div>
          )}

          <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t p-3">
            <p aria-live="polite" className="text-xs text-muted-foreground">
              {pendingIds.length === 1
                ? '1 recurso seleccionado'
                : `${pendingIds.length} recursos seleccionados`}
            </p>

            <div className="flex items-center gap-2">
              <Dialog.Close asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={addition.isPending}
                >
                  Cancelar
                </Button>
              </Dialog.Close>

              <Button
                type="button"
                size="sm"
                disabled={interactionDisabled || pendingIds.length === 0}
                onClick={() => void addSelectedResources()}
              >
                {addition.isPending && (
                  <LoaderCircle
                    aria-hidden="true"
                    className="motion-safe:animate-spin"
                  />
                )}

                {addition.isPending ? 'Agregando...' : 'Agregar al panel'}
              </Button>
            </div>
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
