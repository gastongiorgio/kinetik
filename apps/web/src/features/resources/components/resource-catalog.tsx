import { NotificationToast } from '@/components/ui/notification-toast';

import { useState } from 'react';

import type { MediaAsset, MediaType, Project } from '@kinetik/contracts';

import { Film, Images, Music, Search } from 'lucide-react';

import { SelectableCard } from '@/components/ui/selectable-card';
import { getMediaAssetContentUrl } from '@/lib/api/resources';
import { cn } from '@/lib/utils';

import type { useMediaAssets } from '../hooks/use-resources';
import type { useProductions } from '@/features/productions/hooks/use-productions';

import {
  formatResourceSize,
  getResourceScopeLabel,
  mediaTypeLabels,
  resourceFieldClassName
} from '../resource-presentation';

const resourceSortOptions = [
  { value: 'newest', label: 'Más recientes' },
  { value: 'oldest', label: 'Más antiguos' },
  { value: 'name-asc', label: 'Nombre A–Z' },
  { value: 'name-desc', label: 'Nombre Z–A' },
  { value: 'size-desc', label: 'Mayor tamaño' },
  { value: 'size-asc', label: 'Menor tamaño' }
] as const;

type ResourceSortOrder = (typeof resourceSortOptions)[number]['value'];

function sortResources(
  assets: MediaAsset[],
  order: ResourceSortOrder
): MediaAsset[] {
  return [...assets].sort((first, second) => {
    let comparison: number;

    switch (order) {
      case 'oldest':
        comparison = Date.parse(first.createdAt) - Date.parse(second.createdAt);
        break;

      case 'name-asc':
        comparison = first.name.localeCompare(second.name, 'es', {
          sensitivity: 'base',
          numeric: true
        });
        break;

      case 'name-desc':
        comparison = second.name.localeCompare(first.name, 'es', {
          sensitivity: 'base',
          numeric: true
        });
        break;

      case 'size-desc':
        comparison = second.file.sizeBytes - first.file.sizeBytes;
        break;

      case 'size-asc':
        comparison = first.file.sizeBytes - second.file.sizeBytes;
        break;

      case 'newest':
        comparison = Date.parse(second.createdAt) - Date.parse(first.createdAt);
        break;
    }

    return comparison || first.id.localeCompare(second.id);
  });
}

interface ResourceCatalogProps {
  resources: ReturnType<typeof useMediaAssets>;
  projects: Project[];
  projectsAvailable: boolean;
  projectId: string;
  productionId: string;
  productions: ReturnType<typeof useProductions>;
  mediaType: MediaType | '';
  search: string;
  selectedId: string | null;
  selectionLocked: boolean;
  onProjectChange: (id: string) => void;
  onProductionChange: (id: string) => void;
  onMediaTypeChange: (type: MediaType | '') => void;
  onSearchChange: (search: string) => void;
  onSelect: (id: string | null) => void;
}

function ResourceThumbnail({ asset }: { asset: MediaAsset }) {
  const { metadata } = asset.file;

  return (
    <div className="flex aspect-4/3 w-16 shrink-0 items-center justify-center overflow-hidden rounded-md bg-canvas">
      {metadata.mediaType === 'IMAGE' ? (
        <img
          src={getMediaAssetContentUrl(asset.id)}
          alt=""
          loading="lazy"
          className="h-full w-full object-contain"
        />
      ) : metadata.mediaType === 'VIDEO' ? (
        <Film aria-hidden="true" className="size-6 text-muted-foreground" />
      ) : (
        <Music aria-hidden="true" className="size-6 text-muted-foreground" />
      )}
    </div>
  );
}

export function ResourceCatalog({
  resources,
  projects,
  projectsAvailable,
  projectId,
  productionId,
  productions,
  mediaType,
  search,
  selectedId,
  selectionLocked,
  onProjectChange,
  onProductionChange,
  onMediaTypeChange,
  onSearchChange,
  onSelect
}: ResourceCatalogProps) {
  const [sortOrder, setSortOrder] = useState<ResourceSortOrder>('newest');

  const hasActiveFilters = search.trim().length > 0 || mediaType !== '';

  const canClearFilters = search.length > 0 || mediaType !== '';

  const sortedResources = resources.isSuccess
    ? sortResources(resources.data, sortOrder)
    : [];

  function clearFilters() {
    if (selectionLocked) {
      return;
    }

    onSearchChange('');
    onMediaTypeChange('');
  }

  return (
    <section
      aria-labelledby="resource-catalog-heading"
      className="kinetik-workspace-list"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="resource-catalog-heading" className="text-sm font-semibold">
            Mis recursos
          </h2>

          {resources.isSuccess && (
            <p className="text-xs text-muted-foreground">
              {resources.data.length}{' '}
              {hasActiveFilters
                ? resources.data.length === 1
                  ? 'resultado'
                  : 'resultados'
                : resources.data.length === 1
                  ? 'recurso disponible'
                  : 'recursos disponibles'}
            </p>
          )}
        </div>

        <div className="min-w-0 max-w-32">
          <label htmlFor="resource-sort" className="sr-only">
            Ordenar por
          </label>

          <select
            id="resource-sort"
            value={sortOrder}
            disabled={selectionLocked}
            onChange={(event) => {
              const option = resourceSortOptions.find(
                (item) => item.value === event.target.value
              );

              if (option) {
                setSortOrder(option.value);
              }
            }}
            className={cn(resourceFieldClassName, 'px-2 py-1.5 text-xs')}
          >
            {resourceSortOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="workspace-panel grid gap-2 rounded-lg border bg-card p-2.5">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="resource-search" className="text-xs font-medium">
              Buscar recursos
            </label>

            {canClearFilters && (
              <button
                type="button"
                disabled={selectionLocked}
                onClick={clearFilters}
                className="rounded-sm text-xs text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
              >
                Limpiar filtros
              </button>
            )}
          </div>

          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
            />

            <input
              id="resource-search"
              type="search"
              maxLength={120}
              value={search}
              disabled={selectionLocked}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Nombre o archivo original"
              className={cn(resourceFieldClassName, 'py-1.5 pr-2 pl-8 text-xs')}
            />
          </div>
        </div>

        <div className="grid min-w-0 grid-cols-2 gap-2">
          <div className="min-w-0 space-y-1">
            <label
              htmlFor="resource-project-filter"
              className="text-xs font-medium"
            >
              Biblioteca
            </label>

            <select
              id="resource-project-filter"
              value={projectId}
              disabled={!projectsAvailable || selectionLocked}
              onChange={(event) => onProjectChange(event.target.value)}
              className={cn(resourceFieldClassName, 'px-2 py-1.5 text-xs')}
            >
              <option value="">Solo globales</option>

              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                  {project.status === 'ARCHIVED' ? ' (Archivado)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-0 space-y-1">
            <label
              htmlFor="resource-type-filter"
              className="text-xs font-medium"
            >
              Tipo de recurso
            </label>

            <select
              id="resource-type-filter"
              value={mediaType}
              disabled={selectionLocked}
              onChange={(event) => {
                const value = event.target.value;

                if (
                  value === '' ||
                  value === 'IMAGE' ||
                  value === 'VIDEO' ||
                  value === 'AUDIO'
                ) {
                  onMediaTypeChange(value);
                }
              }}
              className={cn(resourceFieldClassName, 'px-2 py-1.5 text-xs')}
            >
              <option value="">Todos los tipos</option>
              <option value="IMAGE">Imágenes</option>
              <option value="VIDEO">Videos</option>
              <option value="AUDIO">Audios</option>
            </select>
          </div>
        </div>

        {projectId && (
          <div className="min-w-0 space-y-1">
            <label
              htmlFor="resource-production-filter"
              className="text-xs font-medium"
            >
              Contenido
            </label>

            <select
              id="resource-production-filter"
              value={productionId}
              disabled={
                selectionLocked ||
                !projectsAvailable ||
                !productions.isSuccess ||
                productions.isFetching
              }
              onChange={(event) => onProductionChange(event.target.value)}
              className={cn(resourceFieldClassName, 'px-2 py-1.5 text-xs')}
            >
              <option value="">Sin contenido seleccionado</option>

              {productions.isSuccess &&
                productions.data.map((production) => (
                  <option key={production.id} value={production.id}>
                    {production.name}
                  </option>
                ))}
            </select>

            {productions.isPending && (
              <p role="status" className="text-xs text-muted-foreground">
                Cargando contenidos...
              </p>
            )}

            {productions.isError && (
              <div className="space-y-1">
                <p role="alert" className="text-xs text-destructive">
                  No se pudieron cargar los contenidos.
                </p>

                <button
                  type="button"
                  disabled={productions.isFetching || selectionLocked}
                  onClick={() => void productions.refetch()}
                  className="text-xs text-primary hover:underline disabled:opacity-50"
                >
                  Reintentar contenidos
                </button>
              </div>
            )}
          </div>
        )}

        <p className="text-xs text-muted-foreground">
          {productionId
            ? 'Incluye los recursos globales, del proyecto y exclusivos del contenido.'
            : projectId
              ? 'Incluye los recursos globales y los del proyecto.'
              : 'Recursos reutilizables en cualquier proyecto.'}
        </p>
      </div>

      {resources.isError ? (
        <NotificationToast
          tone="error"
          title="Recursos no disponibles"
          message="No se pudieron cargar los recursos."
          action={{
            label: 'Reintentar listado',
            disabled: resources.isFetching,
            onClick: () => void resources.refetch()
          }}
        />
      ) : resources.isPending ? (
        <p
          role="status"
          className="rounded-xl border bg-card p-5 text-muted-foreground"
        >
          Cargando recursos...
        </p>
      ) : resources.data.length === 0 ? (
        <div
          className="kinetik-workspace-items auto-rows-max"
          onClick={() => {
            if (!selectionLocked) {
              onSelect(null);
            }
          }}
        >
          <div className="space-y-3 rounded-xl border border-dashed bg-card p-8 text-center">
            <Images
              aria-hidden="true"
              className="mx-auto size-9 text-muted-foreground"
            />

            <h3 className="font-semibold">
              {hasActiveFilters
                ? 'No se encontraron recursos'
                : 'No hay recursos para mostrar'}
            </h3>

            <p className="text-sm text-muted-foreground">
              {hasActiveFilters
                ? 'Probá otra búsqueda o cambiá los filtros.'
                : 'Importá un archivo multimedia para empezar.'}
            </p>
          </div>
        </div>
      ) : (
        <div
          className="kinetik-workspace-items auto-rows-max"
          onClick={(event) => {
            if (event.target === event.currentTarget && !selectionLocked) {
              onSelect(null);
            }
          }}
        >
          {sortedResources.map((asset) => {
            const selected = selectedId === asset.id;

            return (
              <SelectableCard
                key={asset.id}
                label={`Seleccionar ${asset.name}`}
                selected={selected}
                disabled={selectionLocked}
                onSelect={() => onSelect(selected ? null : asset.id)}
                selectionDescription={asset.name}
                className="p-2"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <ResourceThumbnail asset={asset} />

                  <div className="min-w-0 flex-1 space-y-1 pr-5">
                    <h3 className="line-clamp-2 h-8 text-xs leading-4 font-semibold wrap-break-word">
                      {asset.name}
                    </h3>

                    <p className="truncate text-xs text-muted-foreground">
                      {mediaTypeLabels[asset.file.metadata.mediaType]} ·{' '}
                      {asset.file.metadata.format} ·{' '}
                      {formatResourceSize(asset.file.sizeBytes)}
                    </p>

                    <p className="truncate text-xs text-muted-foreground">
                      {getResourceScopeLabel(asset.scope, projects)}
                    </p>
                  </div>
                </div>
              </SelectableCard>
            );
          })}
        </div>
      )}
    </section>
  );
}
