import type { Project } from '@kinetik/contracts';
import { useEffect, useRef, type ReactNode } from 'react';
import { Clapperboard, Plus } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { SelectableCard } from '@/components/ui/selectable-card';
import type { useProductions } from '../hooks/use-productions';

import {
  productionFieldClassName,
  productionTypes
} from '../production-presentation';

import { ProductionDetails } from './production-details';

interface ProductionListProps {
  productions: ReturnType<typeof useProductions>;
  projects: Project[];
  projectsAvailable: boolean;
  projectFilter: string;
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
  const creationActionRef = useRef<HTMLDivElement>(null);
  const creationTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!creationOpen) {
      return;
    }

    function handleOutsideClick(event: PointerEvent) {
      const action = creationActionRef.current;

      if (
        action &&
        event.target instanceof Node &&
        !action.contains(event.target)
      ) {
        onCloseCreation();
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented) {
        return;
      }

      const restoreFocus = creationActionRef.current?.contains(
        document.activeElement
      );

      onCloseCreation();

      if (restoreFocus) {
        creationTriggerRef.current?.focus();
      }
    }

    document.addEventListener('pointerdown', handleOutsideClick, true);

    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('pointerdown', handleOutsideClick, true);

      document.removeEventListener('keydown', handleEscape);
    };
  }, [creationOpen, onCloseCreation]);

  const selectedProduction = productions.isSuccess
    ? productions.data.find((production) => production.id === selectedId)
    : undefined;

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
              {productions.data.length}{' '}
              {productions.data.length === 1
                ? 'contenido disponible'
                : 'contenidos disponibles'}
            </p>
          )}
        </div>

        <div
          ref={creationActionRef}
          className={
            creationOpen
              ? 'relative min-w-0 w-full desktop:w-auto'
              : 'relative min-w-0'
          }
        >
          <Button
            ref={creationTriggerRef}
            type="button"
            size="sm"
            disabled={!creationOpen && !canCreate}
            aria-expanded={creationOpen}
            aria-controls="production-creation-panel"
            onClick={onToggleCreation}
          >
            <Plus aria-hidden="true" />
            Crear contenido
          </Button>

          <div
            id="production-creation-panel"
            hidden={!creationOpen}
            className="mt-2 w-full desktop:absolute desktop:top-full desktop:right-0 desktop:z-30 desktop:max-h-[calc(100dvh-8rem)] desktop:w-[22rem] desktop:overflow-y-auto desktop:rounded-xl desktop:shadow-xl"
          >
            {creationPanel}
          </div>
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <label
          htmlFor="productions-project-filter"
          className="shrink-0 text-xs font-medium"
        >
          Filtrar por proyecto
        </label>

        <div className="w-64 max-w-full">
          <select
            id="productions-project-filter"
            value={projectFilter}
            disabled={!projectsAvailable}
            onChange={(event) => onFilterChange(event.target.value)}
            className={productionFieldClassName}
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
      ) : (
        <div
          className="kinetik-workspace-items auto-rows-max grid-cols-[repeat(auto-fill,minmax(min(100%,12rem),1fr))]"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              onSelect(null);
            }
          }}
        >
          {productions.data.map((production) => {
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
