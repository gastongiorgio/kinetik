import type { Project } from '@kinetik/contracts';
import { useEffect, type ReactNode } from 'react';
import { ArrowDownWideNarrow, Clapperboard, Search, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { SelectableCard } from '@/components/ui/selectable-card';
import { WorkspaceCreationPanel } from '@/components/ui/workspace-creation-panel';
import type { useProductions } from '../hooks/use-productions';

import {
  productionFieldClassName,
  productionTypes
} from '../production-presentation';

import { cn } from '@/lib/utils';
import {
  filterAndSortProductions,
  hasProductionFilters,
  productionSortOptions,
  type ProductionCatalogFilters
} from '../production-catalog';

import { ProductionDetails } from './production-details';

interface ProductionListProps {
  productions: ReturnType<typeof useProductions>;
  projects: Project[];
  projectsAvailable: boolean;
  projectFilter: string;
  filters: ProductionCatalogFilters;
  onFiltersChange: (filters: ProductionCatalogFilters) => void;
  selectedId: string | null;
  onFilterChange: (projectId: string) => void;
  onSelect: (id: string | null) => void;
  onOpenEditor?: (id: string) => void;
  creationOpen: boolean;
  canCreate: boolean;
  onToggleCreation: () => void;
  onCloseCreation: () => void;
  creationPanel: ReactNode;
}

export function ProductionList({
  productions,
  projects,
  projectsAvailable,
  projectFilter,
  filters,
  onFiltersChange,
  selectedId,
  onFilterChange,
  onSelect,
  onOpenEditor,
  creationOpen,
  canCreate,
  onToggleCreation,
  onCloseCreation,
  creationPanel
}: ProductionListProps) {
  const visibleProductions = productions.isSuccess
    ? filterAndSortProductions(productions.data, filters)
    : [];

  const localFiltersActive = hasProductionFilters(filters);
  const filtersActive = localFiltersActive || projectFilter !== '';

  const selectedProduction = visibleProductions.find(
    (production) => production.id === selectedId
  );

  const selectionHidden =
    productions.isSuccess && selectedId !== null && !selectedProduction;

  useEffect(() => {
    if (selectionHidden) {
      onSelect(null);
    }
  }, [selectionHidden, onSelect]);

  const compactFieldClassName = cn(
    productionFieldClassName,
    'h-9 min-h-0 rounded-control px-2 py-1 text-sm'
  );

  function clearFilters() {
    onFiltersChange({
      ...filters,
      search: '',
      contentType: ''
    });

    if (projectFilter && projectsAvailable) {
      onFilterChange('');
    }
  }

  return (
    <section
      aria-labelledby="productions-list-heading"
      className="kinetik-workspace-list desktop:flex-1"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onSelect(null);
        }
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="productions-list-heading" className="font-semibold">
            Mis contenidos
          </h2>

          {productions.isSuccess && (
            <p className="text-xs text-muted-foreground">
              {localFiltersActive
                ? `${visibleProductions.length} de ${productions.data.length} contenidos`
                : `${productions.data.length} ${
                    productions.data.length === 1
                      ? 'contenido disponible'
                      : 'contenidos disponibles'
                  }`}
            </p>
          )}
        </div>

        <WorkspaceCreationPanel
          id="production-creation-panel"
          label="Crear contenido"
          open={creationOpen}
          canCreate={canCreate}
          onToggle={onToggleCreation}
          onClose={onCloseCreation}
        >
          {creationPanel}
        </WorkspaceCreationPanel>
      </div>

      <div
        role="group"
        aria-label="Búsqueda y filtros de contenido"
        className="flex shrink-0 flex-wrap items-center gap-2"
      >
        <div className="relative w-64 max-w-full">
          <label htmlFor="productions-search" className="sr-only">
            Buscar contenido
          </label>

          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          />

          <input
            id="productions-search"
            type="search"
            maxLength={120}
            value={filters.search}
            placeholder="Buscar contenido..."
            onChange={(event) =>
              onFiltersChange({
                ...filters,
                search: event.target.value
              })
            }
            className={cn(compactFieldClassName, 'pl-8')}
          />
        </div>

        <div className="w-56 max-w-full">
          <label htmlFor="productions-project-filter" className="sr-only">
            Filtrar por proyecto
          </label>

          <select
            id="productions-project-filter"
            value={projectFilter}
            disabled={!projectsAvailable}
            onChange={(event) => onFilterChange(event.target.value)}
            className={compactFieldClassName}
          >
            <option value="">Todos los proyectos</option>

            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
                {project.status === 'ARCHIVED' ? ' (Archivado)' : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="w-40 max-w-full">
          <label htmlFor="productions-type-filter" className="sr-only">
            Filtrar por tipo
          </label>

          <select
            id="productions-type-filter"
            value={filters.contentType}
            onChange={(event) => {
              const value = event.target.value;

              if (
                value === '' ||
                value === 'REEL' ||
                value === 'STORY' ||
                value === 'CAROUSEL'
              ) {
                onFiltersChange({
                  ...filters,
                  contentType: value
                });
              }
            }}
            className={compactFieldClassName}
          >
            <option value="">Todos los tipos</option>
            <option value="REEL">Reels</option>
            <option value="STORY">Historias</option>
            <option value="CAROUSEL">Carruseles</option>
          </select>
        </div>

        <div className="relative w-48 max-w-full">
          <label htmlFor="productions-sort" className="sr-only">
            Ordenar contenidos
          </label>

          <ArrowDownWideNarrow
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          />

          <select
            id="productions-sort"
            value={filters.sort}
            onChange={(event) => {
              const option = productionSortOptions.find(
                (item) => item.value === event.target.value
              );

              if (option) {
                onFiltersChange({
                  ...filters,
                  sort: option.value
                });
              }
            }}
            className={cn(compactFieldClassName, 'pl-8')}
          >
            {productionSortOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        {filtersActive && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={!localFiltersActive && !projectsAvailable}
            aria-label="Limpiar filtros"
            title="Limpiar filtros"
            onClick={clearFilters}
          >
            <X aria-hidden="true" />
            Limpiar
          </Button>
        )}
      </div>

      {!creationOpen && projectsAvailable && !canCreate && (
        <p className="text-xs text-muted-foreground">
          Necesitás un proyecto activo para empezar a crear contenido.
        </p>
      )}

      {productions.isError ? (
        <div className="workspace-panel space-y-3 rounded-xl border bg-card p-4">
          <p role="alert" className="text-sm text-destructive">
            No se pudieron cargar los contenidos.
          </p>

          <p className="text-sm text-muted-foreground">
            Revisá el estado de la conexión e intentá de nuevo.
          </p>

          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={productions.isFetching}
            onClick={() => void productions.refetch()}
          >
            Reintentar listado
          </Button>
        </div>
      ) : productions.isPending ? (
        <div className="workspace-panel rounded-xl border bg-card p-4">
          <p role="status" className="text-sm text-muted-foreground">
            Cargando contenidos...
          </p>
        </div>
      ) : productions.data.length === 0 ? (
        <div className="space-y-3 rounded-xl border border-dashed bg-card p-6 text-center">
          <Clapperboard
            className="mx-auto size-8 text-muted-foreground"
            aria-hidden="true"
          />

          <h3 className="font-semibold">
            {projectFilter
              ? 'Este proyecto todavía no tiene contenido'
              : 'Todavía no tenés contenido'}
          </h3>

          <p className="text-sm text-muted-foreground">
            Creá contenido dentro de un proyecto activo.
          </p>
        </div>
      ) : visibleProductions.length === 0 ? (
        <div className="space-y-3 rounded-xl border border-dashed bg-card p-6 text-center">
          <Search
            aria-hidden="true"
            className="mx-auto size-8 text-muted-foreground"
          />

          <h3 className="font-semibold">No encontramos contenidos</h3>

          <p className="text-sm text-muted-foreground">
            Probá con otro nombre o modificá los filtros.
          </p>

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              onFiltersChange({
                ...filters,
                search: '',
                contentType: ''
              })
            }
          >
            Mostrar todos los resultados
          </Button>
        </div>
      ) : (
        <div
          className="kinetik-workspace-items auto-rows-max grid-cols-[repeat(auto-fill,minmax(min(100%,12rem),1fr))]"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              onSelect(null);
            }
          }}
        >
          {visibleProductions.map((production) => {
            const selected = selectedId === production.id;

            const project = projects.find(
              (item) => item.id === production.projectId
            );

            const { icon: Icon, label } =
              productionTypes[production.contentType];

            return (
              <SelectableCard
                key={production.id}
                label={`Seleccionar ${production.name}`}
                selected={selected}
                onSelect={() => {
                  onSelect(selected ? null : production.id);
                }}
                onOpen={
                  onOpenEditor
                    ? () => {
                        onSelect(production.id);
                        onOpenEditor(production.id);
                      }
                    : undefined
                }
                selectionDescription={
                  onOpenEditor
                    ? 'Clic para seleccionar. Doble clic para abrir el editor.'
                    : 'Clic para seleccionar o quitar la selección.'
                }
                className="gap-2 p-2"
              >
                <div className="space-y-2">
                  <div className="flex aspect-[16/10] items-center justify-center rounded-md bg-canvas">
                    <Icon
                      aria-hidden="true"
                      className="size-10 text-muted-foreground"
                    />
                  </div>

                  <div className="min-w-0 space-y-1 px-1 pb-1">
                    <h3
                      title={production.name}
                      className="truncate text-sm font-medium"
                    >
                      {production.name}
                    </h3>

                    <p
                      title={`${label} · ${project?.name ?? 'Proyecto no disponible'}`}
                      className="truncate text-xs text-muted-foreground"
                    >
                      {label}
                      {' · '}
                      {project?.name ?? 'Proyecto no disponible'}
                      {project?.status === 'ARCHIVED' ? ' · Archivado' : ''}
                    </p>
                  </div>
                </div>
              </SelectableCard>
            );
          })}
        </div>
      )}

      {selectedProduction && (
        <ProductionDetails
          key={selectedProduction.id}
          summary={selectedProduction}
          projects={projects}
          projectsAvailable={projectsAvailable}
          onOpenEditor={onOpenEditor}
        />
      )}
    </section>
  );
}
