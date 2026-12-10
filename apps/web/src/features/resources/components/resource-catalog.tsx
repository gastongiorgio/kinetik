import type { MediaAsset, MediaType, Project } from '@kinetik/contracts';

import { Film, Images, Music } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { SelectableCard } from '@/components/ui/selectable-card';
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
  selectionLocked: boolean;
  onProjectChange: (id: string) => void;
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
  mediaType,
  search,
  selectedId,
  selectionLocked,
  onProjectChange,
  onMediaTypeChange,
  onSearchChange,
  onSelect
}: ResourceCatalogProps) {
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
              {resources.data.length === 1
                ? 'recurso disponible'
                : 'recursos disponibles'}
            </p>
          )}
        </div>
      </div>

      <div className="workspace-panel grid gap-2 rounded-lg border bg-card p-2.5">
        <div className="space-y-1">
          <label htmlFor="resource-search" className="text-xs font-medium">
            Buscar recursos
          </label>

          <input
            id="resource-search"
            type="search"
            maxLength={120}
            value={search}
            disabled={selectionLocked}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Nombre o archivo original"
            className={cn(resourceFieldClassName, 'px-2 py-1.5 text-xs')}
          />
        </div>

        <div className="space-y-1">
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
            <option value="">Solo recursos globales</option>

            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
                {project.status === 'ARCHIVED' ? ' (Archivado)' : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="resource-type-filter" className="text-xs font-medium">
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

        <p className="text-xs text-muted-foreground">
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

            <h3 className="font-semibold">No hay recursos para mostrar</h3>

            <p className="text-sm text-muted-foreground">
              Importá un archivo multimedia o cambiá los filtros.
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
          {resources.data.map((asset) => {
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
