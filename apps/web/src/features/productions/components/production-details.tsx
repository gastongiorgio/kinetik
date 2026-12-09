import type { Production, Project } from '@kinetik/contracts';
import { Check } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { useProduction } from '../hooks/use-productions';
import {
  formatProductionDate,
  productionTypes
} from '../production-presentation';
import { ProductionRenameForm } from './production-rename-form';

interface ProductionDetailsProps {
  summary: Production;
  projects: Project[];
  projectsAvailable: boolean;
  onClear: () => void;
  onOpenEditor?: (id: string) => void;
}

export function ProductionDetails({
  summary,
  projects,
  projectsAvailable,
  onClear,
  onOpenEditor
}: ProductionDetailsProps) {
  const production = useProduction(summary.id);

  const current = production.isSuccess ? production.data : summary;

  const project = projects.find((item) => item.id === current.projectId);

  const canRename =
    production.isSuccess &&
    !production.isFetching &&
    projectsAvailable &&
    project?.status === 'ACTIVE';

  const { icon: Icon, label } = productionTypes[current.contentType];

  return (
    <section
      aria-label="Producción seleccionada"
      className="workspace-panel workspace-selected min-w-0 space-y-3 rounded-xl border p-3"
    >
      <div className="flex items-start gap-3">
        <div className="rounded-lg bg-accent p-2 text-accent-foreground">
          <Icon className="size-5" aria-hidden="true" />
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <h3 className="font-semibold wrap-break-word">{current.name}</h3>

          <p className="text-xs wrap-break-word text-muted-foreground">
            {label}
            {' · '}
            {project?.name ?? 'Proyecto no disponible'}
            {project?.status === 'ARCHIVED' ? ' · Archivado' : ''}
          </p>
        </div>

        <Check className="size-4 shrink-0 text-primary" aria-hidden="true" />
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <p>Creada: {formatProductionDate(current.createdAt)}</p>

        <p>Modificada: {formatProductionDate(current.updatedAt)}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {onOpenEditor && (
          <Button
            type="button"
            size="sm"
            disabled={!production.isSuccess || production.isFetching}
            onClick={() => onOpenEditor(current.id)}
          >
            Abrir editor
          </Button>
        )}

        <Button type="button" size="sm" variant="ghost" onClick={onClear}>
          Quitar selección
        </Button>
      </div>

      {production.isError ? (
        <div className="space-y-2">
          <p role="alert" className="text-xs text-destructive">
            No se pudo consultar la producción seleccionada.
          </p>

          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={production.isFetching}
            onClick={() => void production.refetch()}
          >
            Reintentar consulta
          </Button>
        </div>
      ) : production.isPending ? (
        <p role="status" className="text-xs text-muted-foreground">
          Consultando producción...
        </p>
      ) : (
        <>
          {project?.status === 'ARCHIVED' ? (
            <p className="rounded-lg border border-warning/30 bg-warning/10 p-2 text-xs text-warning">
              El proyecto está archivado. Esta producción solo está disponible
              para consulta.
            </p>
          ) : !projectsAvailable || !project ? (
            <p className="text-xs text-muted-foreground">
              No se puede confirmar el estado del proyecto asociado. La edición
              está deshabilitada.
            </p>
          ) : null}

          <div className="kinetik-production-card-actions">
            <ProductionRenameForm
              key={current.id}
              production={current}
              canRename={canRename}
            />

            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={production.isFetching}
              onClick={() => void production.refetch()}
            >
              Actualizar detalle
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
