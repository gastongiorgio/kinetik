import type { Project } from '@kinetik/contracts';
import { Check, Clapperboard, RefreshCw } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { useProductions } from '../hooks/use-productions';
import {
  formatProductionDate,
  productionFieldClassName,
  productionTypes
} from '../production-presentation';

interface ProductionListProps {
  productions: ReturnType<typeof useProductions>;
  projects: Project[];
  projectsAvailable: boolean;
  projectFilter: string;
  selectedId: string | null;
  onFilterChange: (projectId: string) => void;
  onSelect: (id: string | null) => void;
}

export function ProductionList({
  productions,
  projects,
  projectsAvailable,
  projectFilter,
  selectedId,
  onFilterChange,
  onSelect
}: ProductionListProps) {
  return (
    <section
      aria-labelledby="productions-list-heading"
      className="min-w-0 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="productions-list-heading" className="text-lg font-semibold">
            Tus producciones
          </h2>

          {productions.isSuccess && (
            <p className="text-xs text-muted-foreground">
              {productions.data.length}{' '}
              {productions.data.length === 1
                ? 'producción disponible'
                : 'producciones disponibles'}
            </p>
          )}
        </div>

        <Button
          type="button"
          variant="outline"
          disabled={productions.isFetching}
          onClick={() => void productions.refetch()}
        >
          <RefreshCw aria-hidden="true" />
          Actualizar
        </Button>
      </div>

      <div className="workspace-panel space-y-2 rounded-xl border bg-card p-4">
        <label
          htmlFor="productions-project-filter"
          className="text-sm font-medium"
        >
          Filtrar por proyecto
        </label>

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

      {productions.isError ? (
        <div className="workspace-panel space-y-3 rounded-xl border bg-card p-5">
          <p role="alert" className="text-sm text-destructive">
            No se pudieron cargar las producciones.
          </p>

          <p className="text-sm text-muted-foreground">
            Comprobá que el backend esté disponible e intentá nuevamente.
          </p>

          <Button
            type="button"
            variant="outline"
            disabled={productions.isFetching}
            onClick={() => void productions.refetch()}
          >
            Reintentar listado
          </Button>
        </div>
      ) : productions.isPending ? (
        <div className="workspace-panel rounded-xl border bg-card p-6">
          <p role="status" className="text-sm text-muted-foreground">
            Cargando producciones...
          </p>
        </div>
      ) : productions.data.length === 0 ? (
        <div className="space-y-3 rounded-xl border border-dashed bg-card p-8 text-center">
          <Clapperboard
            className="mx-auto size-8 text-muted-foreground"
            aria-hidden="true"
          />

          <h3 className="font-semibold">
            {projectFilter
              ? 'Este proyecto todavía no tiene producciones'
              : 'Todavía no tenés producciones'}
          </h3>

          <p className="text-sm text-muted-foreground">
            Utilizá el formulario para crear una producción dentro de un
            proyecto activo.
          </p>
        </div>
      ) : (
        <div className="grid gap-3">
          {productions.data.map((production) => {
            const selected = selectedId === production.id;

            const project = projects.find(
              (item) => item.id === production.projectId
            );

            const { icon: Icon, label } =
              productionTypes[production.contentType];

            return (
              <article
                key={production.id}
                className={cn(
                  'workspace-panel min-w-0 space-y-4 rounded-xl border bg-card p-4',
                  selected && 'workspace-selected border-primary bg-accent/20'
                )}
              >
                <div className="flex items-start gap-3">
                  <div className="rounded-lg bg-accent p-2.5 text-accent-foreground">
                    <Icon className="size-5" aria-hidden="true" />
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <h3 className="font-semibold wrap-break-word">
                      {production.name}
                    </h3>

                    <p className="text-xs text-muted-foreground">{label}</p>

                    <p className="text-xs wrap-break-word text-muted-foreground">
                      {project?.name ?? 'Proyecto no disponible'}

                      {project?.status === 'ARCHIVED' ? ' · Archivado' : ''}
                    </p>
                  </div>

                  {selected && (
                    <Check
                      className="size-4 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-muted-foreground">
                    Creada: {formatProductionDate(production.createdAt)}
                  </p>

                  <Button
                    type="button"
                    variant={selected ? 'secondary' : 'outline'}
                    aria-label={`Seleccionar ${production.name}`}
                    aria-pressed={selected}
                    onClick={() => onSelect(selected ? null : production.id)}
                    className="min-h-10"
                  >
                    {selected ? 'Seleccionada' : 'Seleccionar'}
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
