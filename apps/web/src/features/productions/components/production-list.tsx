import type { Project } from '@kinetik/contracts';
import { useEffect, useRef, type ReactNode } from 'react';
import { Clapperboard, Plus } from 'lucide-react';

import { Button } from '@/components/ui/button';
import type { useProductions } from '../hooks/use-productions';

import {
  formatProductionDate,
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

  return (
    <section
      aria-labelledby="productions-list-heading"
      className="kinetik-workspace-list desktop:flex-1"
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

      <div className="workspace-panel flex flex-wrap items-center gap-2 rounded-lg border bg-card p-3">
        <label
          htmlFor="productions-project-filter"
          className="shrink-0 text-xs font-medium"
        >
          Filtrar por proyecto
        </label>

        <select
          id="productions-project-filter"
          value={projectFilter}
          disabled={!projectsAvailable}
          onChange={(event) => onFilterChange(event.target.value)}
          className={`${productionFieldClassName} min-w-0 flex-1`}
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

      {!creationOpen && projectsAvailable && !canCreate && (
        <p className="text-xs text-muted-foreground">
          Necesitás un proyecto activo para empezar a crear contenido.
        </p>
      )}

      {selectedId === null && (
        <p className="text-xs text-muted-foreground">
          Ningún contenido seleccionado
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
        <div className="kinetik-workspace-items">
          {productions.data.map((production) => {
            if (selectedId === production.id) {
              return (
                <ProductionDetails
                  key={production.id}
                  summary={production}
                  projects={projects}
                  projectsAvailable={projectsAvailable}
                  onClear={() => onSelect(null)}
                  onOpenEditor={onOpenEditor}
                />
              );
            }

            const project = projects.find(
              (item) => item.id === production.projectId
            );

            const { icon: Icon, label } =
              productionTypes[production.contentType];

            return (
              <article
                key={production.id}
                className="workspace-panel min-w-0 rounded-lg border bg-card p-3"
              >
                <div className="flex flex-wrap items-center gap-3">
                  <div className="rounded-lg bg-accent p-2 text-accent-foreground">
                    <Icon className="size-5" aria-hidden="true" />
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <h3 className="font-semibold wrap-break-word">
                      {production.name}
                    </h3>

                    <p className="text-xs wrap-break-word text-muted-foreground">
                      {label}
                      {' · '}
                      {project?.name ?? 'Proyecto no disponible'}
                      {project?.status === 'ARCHIVED' ? ' · Archivado' : ''}
                    </p>

                    <p className="text-xs text-muted-foreground">
                      Creado: {formatProductionDate(production.createdAt)}
                    </p>
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    aria-label={`Seleccionar ${production.name}`}
                    aria-pressed={false}
                    onClick={() => onSelect(production.id)}
                  >
                    Seleccionar
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
