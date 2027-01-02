import type { DashboardModuleId, DashboardResponse } from '@kinetik/contracts';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Film,
  FolderOpen,
  LoaderCircle,
  X,
  type LucideIcon
} from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { getDashboardModule } from '@/lib/api/dashboard';
import {
  formatGeneratedVideoName,
  formatProductionDate,
  productionTypes
} from '@/features/productions/production-presentation';
import { dashboardLabels } from './dashboard-preferences';

const previewLimit = 2;
const listLimit = 15;
type ListModule = Exclude<DashboardModuleId, 'summary'>;
type ListResponse = Exclude<DashboardResponse, { module: 'summary' }>;
type Summary = Extract<DashboardResponse, { module: 'summary' }>;

function useDashboardData(
  module: DashboardModuleId,
  projectId: string | undefined,
  limit = previewLimit,
  offset = 0
) {
  return useQuery({
    queryKey: ['dashboard', module, projectId ?? null, limit, offset],
    queryFn: ({ signal }) =>
      getDashboardModule(module, projectId, limit, offset, signal),
    networkMode: 'always',
    retry: false,
    refetchInterval:
      offset !== 0 || module === 'projects'
        ? false
        : module === 'summary' || module === 'jobs'
          ? 5_000
          : 10_000
  });
}

const emptyMessages: Record<ListModule, string> = {
  drafts: 'No hay contenido pendiente para retomar.',
  jobs: 'Todavía no hay videos generados.',
  projects: 'No hay proyectos activos.'
};

const statusLabels = {
  NOT_STARTED: 'Sin iniciar',
  DRAFT: 'Borrador',
  PENDING: 'En espera',
  RUNNING: 'Generando',
  REVIEW_PENDING: 'Pendiente de revisión',
  APPROVED: 'Listo para descargar',
  REJECTED: 'Rechazado',
  FAILED: 'Error de generación',
  CANCELLED: 'Cancelado',
  INTERRUPTED: 'Interrumpido'
} as const;

type Status = keyof typeof statusLabels;

function StatusText({
  status,
  progress
}: {
  status: Status;
  progress?: number | null;
}) {
  const tone =
    status === 'APPROVED'
      ? 'text-success'
      : status === 'FAILED' || status === 'INTERRUPTED' || status === 'REJECTED'
        ? 'text-destructive'
        : status === 'REVIEW_PENDING'
          ? 'text-warning'
          : status === 'RUNNING' || status === 'PENDING'
            ? 'text-primary'
            : 'text-muted-foreground';
  return (
    <span className={`text-xs font-medium ${tone}`}>
      {statusLabels[status]}
      {status === 'RUNNING' && progress != null ? ` · ${progress}%` : ''}
    </span>
  );
}

const rowClass =
  'flex min-h-12 min-w-0 items-center gap-2 rounded-control px-1.5 py-1.5 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring';

function RecordContent({
  icon: Icon,
  name,
  metadata,
  status,
  progress
}: {
  icon: LucideIcon;
  name: string;
  metadata: string;
  status?: Status;
  progress?: number | null;
}) {
  return (
    <>
      <span className="flex size-7 shrink-0 items-center justify-center rounded-control bg-primary/10 text-primary">
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span
          title={name}
          className="block wrap-break-word text-sm font-medium"
        >
          {name}
        </span>
        <span
          title={metadata}
          className="block truncate text-xs text-muted-foreground"
        >
          {metadata}
        </span>
        {status && (
          <span className="block">
            <StatusText status={status} progress={progress} />
          </span>
        )}
        {status === 'RUNNING' && progress != null && (
          <progress
            aria-label={`Progreso de ${name}`}
            value={progress}
            max={100}
            className="block h-1 w-full max-w-36 accent-primary"
          />
        )}
      </span>
      <ChevronRight
        className="size-4 shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
    </>
  );
}

function DashboardRows({
  data,
  detailed = false
}: {
  data: ListResponse;
  detailed?: boolean;
}) {
  if (data.items.length === 0)
    return (
      <p className="px-2 py-3 text-sm text-muted-foreground">
        {emptyMessages[data.module]}
      </p>
    );

  return (
    <ul className="divide-y divide-border/60">
      {data.module === 'projects'
        ? data.items.map((item) => (
            <li key={item.projectId}>
              <Link
                to="/projects"
                search={{ projectId: item.projectId }}
                className={rowClass}
              >
                <RecordContent
                  icon={FolderOpen}
                  name={item.projectName}
                  metadata={`${item.productions} ${item.productions === 1 ? 'contenido' : 'contenidos'}${detailed ? ' · ' + formatProductionDate(item.updatedAt) : ''}`}
                />
              </Link>
            </li>
          ))
        : data.module === 'drafts'
          ? data.items.map((item) => (
              <li key={item.productionId}>
                <Link
                  to="/productions/$productionId/editor"
                  params={{ productionId: item.productionId }}
                  className={rowClass}
                >
                  <RecordContent
                    icon={productionTypes[item.contentType].icon}
                    name={item.productionName}
                    metadata={`${item.projectName} · ${productionTypes[item.contentType].label}${detailed ? ' · ' + formatProductionDate(item.updatedAt) : ''}`}
                    status={item.status}
                  />
                </Link>
              </li>
            ))
          : data.items.map((item) => (
              <li key={item.jobId}>
                <Link
                  to="/productions/$productionId/editor"
                  params={{ productionId: item.productionId }}
                  search={{ jobId: item.jobId }}
                  className={rowClass}
                >
                  <RecordContent
                    icon={Film}
                    name={formatGeneratedVideoName(
                      item.contentType,
                      item.generationNumber
                    )}
                    metadata={`${item.productionName} · ${item.projectName}${detailed ? ' · ' + formatProductionDate(item.createdAt) : ''}`}
                    status={
                      item.status === 'COMPLETED'
                        ? (item.reviewStatus ?? 'REVIEW_PENDING')
                        : item.status
                    }
                    progress={item.progress}
                  />
                </Link>
              </li>
            ))}
    </ul>
  );
}

function DashboardSummary({ data }: { data: Summary }) {
  const metrics = [
    {
      label: 'Proyectos activos',
      value: data.activeProjects,
      icon: FolderOpen
    },
    { label: 'Contenidos', value: data.productions, icon: Clapperboard },
    {
      label: 'En proceso',
      value: data.activeJobs,
      icon: LoaderCircle
    },
    {
      label: 'Videos aprobados',
      value: data.approvedResults,
      icon: CheckCircle2
    }
  ];
  return (
    <div className="workspace-panel grid grid-cols-2 gap-y-3 rounded-xl border bg-card py-3 @min-[42rem]:grid-cols-4">
      {metrics.map(({ label, value, icon: Icon }) => (
        <div
          key={label}
          className="flex min-w-0 justify-center px-2 @min-[42rem]:border-r @min-[42rem]:last:border-r-0"
        >
          <div className="flex min-w-0 flex-col items-center gap-1 text-center">
            <div className="flex items-center gap-2">
              <Icon
                aria-hidden="true"
                className="size-4 shrink-0 text-primary"
              />
              <span className="text-xl font-semibold tabular-nums">
                {value}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">{label}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

function QueryFeedback({
  query,
  children
}: {
  query: ReturnType<typeof useDashboardData>;
  children?: ReactNode;
}) {
  return (
    <>
      {query.isError && (
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-2">
          <p role="alert" className="flex-1 text-xs text-destructive">
            {query.data
              ? 'No se pudo actualizar. Se muestran los últimos datos consultados.'
              : 'No se pudo consultar este módulo.'}
          </p>
          <Button
            type="button"
            variant="outline"
            size="xs"
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
          >
            Reintentar
          </Button>
        </div>
      )}
      {!query.data && query.isPending && (
        <p
          role="status"
          className="flex items-center gap-2 px-2 py-3 text-sm text-muted-foreground"
        >
          <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
          Consultando…
        </p>
      )}
      {children}
    </>
  );
}

function AllRecords({
  module,
  projectId
}: {
  module: ListModule;
  projectId: string | undefined;
}) {
  const [offset, setOffset] = useState(0);
  const query = useDashboardData(module, projectId, listLimit, offset);
  const data = query.data?.module !== 'summary' ? query.data : undefined;

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        <QueryFeedback query={query}>
          {data && <DashboardRows data={data} detailed />}
        </QueryFeedback>
      </div>
      <footer className="flex shrink-0 items-center justify-between gap-2 border-t p-3 text-xs text-muted-foreground">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={offset === 0 || query.isFetching}
          onClick={() => setOffset((value) => Math.max(0, value - listLimit))}
        >
          <ChevronLeft aria-hidden="true" /> Anterior
        </Button>
        <span>Página {Math.floor(offset / listLimit) + 1}</span>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!data?.hasMore || query.isFetching || query.isError}
          onClick={() => setOffset((value) => value + listLimit)}
        >
          Siguiente <ChevronRight aria-hidden="true" />
        </Button>
      </footer>
    </>
  );
}

export function DashboardModule({
  module,
  projectId
}: {
  module: DashboardModuleId;
  projectId: string | undefined;
}) {
  const query = useDashboardData(module, projectId);
  const data = query.data;
  const [open, setOpen] = useState(false);
  const title = dashboardLabels[module];

  if (module === 'summary') {
    return (
      <section aria-label={title} className="col-span-full min-w-0 space-y-2">
        <QueryFeedback query={query}>
          {data?.module === 'summary' && <DashboardSummary data={data} />}
        </QueryFeedback>
      </section>
    );
  }

  return (
    <section
      aria-label={title}
      className="workspace-panel flex min-w-0 flex-col rounded-xl border bg-card p-3"
    >
      <header className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">{title}</h2>
        <Dialog.Root open={open} onOpenChange={setOpen}>
          <Dialog.Trigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              disabled={
                !data || data.module === 'summary' || data.items.length === 0
              }
              aria-label={`Ver todos: ${title}`}
            >
              Ver todos <ChevronRight aria-hidden="true" />
            </Button>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-50 bg-black/35 backdrop-blur-sm" />
            <Dialog.Content className="fixed top-1/2 left-1/2 z-50 flex max-h-[85dvh] w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border bg-card text-card-foreground shadow-2xl outline-none">
              <header className="flex shrink-0 items-center justify-between gap-2 border-b p-3">
                <Dialog.Title className="text-base font-semibold">
                  {title}
                </Dialog.Title>
                <Dialog.Description className="sr-only">
                  Listado de registros del proyecto seleccionado.
                </Dialog.Description>
                <Dialog.Close asChild>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Cerrar listado"
                  >
                    <X aria-hidden="true" />
                  </Button>
                </Dialog.Close>
              </header>
              {open && (
                <AllRecords
                  key={projectId ?? 'all'}
                  module={module}
                  projectId={projectId}
                />
              )}
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </header>
      <QueryFeedback query={query}>
        {data && data.module !== 'summary' && <DashboardRows data={data} />}
      </QueryFeedback>
    </section>
  );
}
