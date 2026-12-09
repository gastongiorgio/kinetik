import type { MediaAsset, MediaType, Project } from '@kinetik/contracts';

import { Check, Film, Images, Music, RefreshCw } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { getMediaAssetContentUrl } from '@/lib/api/resources';
import { cn } from '@/lib/utils';

import type { useMediaAssets } from '../hooks/use-resources';

import {
  formatResourceSize,
  getResourceScopeLabel,
  mediaTypeLabels,
  resourceFieldClassName
} from '../resource-presentation';

interface ResourceCatalogProps {
  resources: ReturnType<typeof useMediaAssets>;
  projects: Project[];
  projectsAvailable: boolean;
  projectId: string;
  mediaType: MediaType | '';
  search: string;
  selectedId: string | null;
  onProjectChange: (id: string) => void;
  onMediaTypeChange: (type: MediaType | '') => void;
  onSearchChange: (search: string) => void;
  onSelect: (id: string) => void;
}

function ResourceThumbnail({ asset }: { asset: MediaAsset }) {
  const { metadata } = asset.file;

  return (
    <div className="flex aspect-video items-center justify-center overflow-hidden rounded-lg bg-canvas">
      {metadata.mediaType === 'IMAGE' ? (
        <img
          src={getMediaAssetContentUrl(asset.id)}
          alt=""
          loading="lazy"
          className="h-full w-full object-contain"
        />
      ) : metadata.mediaType === 'VIDEO' ? (
        <Film aria-hidden="true" className="size-10 text-muted-foreground" />
      ) : (
        <Music aria-hidden="true" className="size-10 text-muted-foreground" />
      )}
    </div>
  );
}

export function ResourceCatalog({
  resources,
  projects,
  projectsAvailable,
  projectId,
  mediaType,
  search,
  selectedId,
  onProjectChange,
  onMediaTypeChange,
  onSearchChange,
  onSelect
}: ResourceCatalogProps) {
  return (
    <section
      aria-labelledby="resource-catalog-heading"
      className="min-w-0 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="resource-catalog-heading" className="text-lg font-semibold">
            Tus recursos
          </h2>

          {resources.isSuccess && (
            <p className="text-xs text-muted-foreground">
              {resources.data.length}{' '}
              {resources.data.length === 1
                ? 'recurso disponible'
                : 'recursos disponibles'}
            </p>
          )}
        </div>

        <Button
          type="button"
          variant="outline"
          disabled={resources.isFetching}
          onClick={() => void resources.refetch()}
        >
          <RefreshCw aria-hidden="true" />
          Actualizar recursos
        </Button>
      </div>

      <div className="workspace-panel grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-2">
        <div className="space-y-2 sm:col-span-2">
          <label htmlFor="resource-search" className="font-medium">
            Buscar recursos
          </label>

          <input
            id="resource-search"
            type="search"
            maxLength={120}
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Nombre o archivo original"
            className={resourceFieldClassName}
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="resource-project-filter" className="font-medium">
            Biblioteca
          </label>

          <select
            id="resource-project-filter"
            value={projectId}
            disabled={!projectsAvailable}
            onChange={(event) => onProjectChange(event.target.value)}
            className={resourceFieldClassName}
          >
            <option value="">Solo recursos globales</option>

            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
                {project.status === 'ARCHIVED' ? ' (Archivado)' : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <label htmlFor="resource-type-filter" className="font-medium">
            Tipo de recurso
          </label>

          <select
            id="resource-type-filter"
            value={mediaType}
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
            className={resourceFieldClassName}
          >
            <option value="">Todos los tipos</option>
            <option value="IMAGE">Imágenes</option>
            <option value="VIDEO">Videos</option>
            <option value="AUDIO">Audios</option>
          </select>
        </div>

        <p className="text-xs text-muted-foreground sm:col-span-2">
          {projectId
            ? 'Se muestran los recursos globales y los propios de este proyecto. No se incluyen recursos de otros proyectos.'
            : 'Se muestran únicamente los recursos globales, reutilizables en cualquier proyecto.'}
        </p>
      </div>

      {resources.isError ? (
        <div className="workspace-panel space-y-3 rounded-xl border bg-card p-5">
          <p role="alert" className="text-sm text-destructive">
            No se pudieron cargar los recursos.
          </p>

          <Button
            type="button"
            variant="outline"
            disabled={resources.isFetching}
            onClick={() => void resources.refetch()}
          >
            Reintentar listado
          </Button>
        </div>
      ) : resources.isPending ? (
        <p
          role="status"
          className="rounded-xl border bg-card p-5 text-muted-foreground"
        >
          Cargando recursos...
        </p>
      ) : resources.data.length === 0 ? (
        <div className="space-y-3 rounded-xl border border-dashed bg-card p-8 text-center">
          <Images
            aria-hidden="true"
            className="mx-auto size-9 text-muted-foreground"
          />

          <h3 className="font-semibold">No hay recursos para mostrar</h3>

          <p className="text-sm text-muted-foreground">
            Importá un archivo multimedia o cambiá los filtros.
          </p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
          {resources.data.map((asset) => {
            const selected = selectedId === asset.id;

            return (
              <article
                key={asset.id}
                className={cn(
                  'workspace-panel min-w-0 rounded-xl border bg-card p-3',
                  selected && 'workspace-selected'
                )}
              >
                <button
                  type="button"
                  aria-label={`Seleccionar ${asset.name}`}
                  aria-pressed={selected}
                  onClick={() => onSelect(asset.id)}
                  className="block w-full space-y-3 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <ResourceThumbnail asset={asset} />

                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1 space-y-1">
                      <h3 className="font-semibold wrap-break-word">
                        {asset.name}
                      </h3>

                      <p className="text-xs text-muted-foreground">
                        {mediaTypeLabels[asset.file.metadata.mediaType]} ·{' '}
                        {asset.file.metadata.format} ·{' '}
                        {formatResourceSize(asset.file.sizeBytes)}
                      </p>

                      <p className="text-xs wrap-break-word text-muted-foreground">
                        {getResourceScopeLabel(asset.scope, projects)}
                      </p>
                    </div>

                    {selected && (
                      <Check
                        aria-hidden="true"
                        className="size-4 shrink-0 text-primary"
                      />
                    )}
                  </div>
                </button>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
