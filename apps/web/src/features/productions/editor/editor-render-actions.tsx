import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import {
  Check,
  Download,
  Film,
  History,
  LoaderCircle,
  Trash2,
  X
} from 'lucide-react';
import { Dialog, Popover } from 'radix-ui';
import type {
  ContentType,
  ProductionRenderEntry,
  RenderJob
} from '@kinetik/contracts';
import { Button } from '@/components/ui/button';
import { ContextualDeleteConfirmation } from '@/components/ui/contextual-delete-confirmation';
import {
  cancelVideo,
  deleteVideo,
  generateVideo,
  getRenderHistory,
  prepareVideoDownload,
  renderVideoUrl,
  reviewVideo
} from '@/lib/api/render-results';

import { formatGeneratedVideoName } from '../production-presentation';

interface Props {
  initialJobId?: string;
  productionId: string;
  contentType: ContentType;
  revision: number | null;
  canGenerate: boolean;
}

type Action =
  | { kind: 'generate'; revision: number }
  | {
      kind: 'cancel' | 'approve' | 'reject' | 'download' | 'delete';
      id: string;
    };

const isActive = (job: RenderJob) =>
  job.status === 'PENDING' || job.status === 'RUNNING';

function statusLabel(entry: ProductionRenderEntry) {
  const { job, review, result } = entry;
  if (entry.deletionPending) return 'Eliminación pendiente';
  if (job.status === 'COMPLETED') {
    if (!result) return 'Archivo no disponible';
    if (review?.status === 'APPROVED') return 'Listo para descargar';
    if (review?.status === 'REJECTED') return 'Rechazado';
    return 'Pendiente de revisión';
  }
  if (job.status === 'RUNNING' && job.errorCode === 'STOP_UNCONFIRMED')
    return 'Detención sin confirmar';
  if (job.status === 'RUNNING' && job.cancellationRequestedAt)
    return 'Cancelando';
  return {
    PENDING: 'En espera',
    RUNNING: 'Generando',
    FAILED: 'Error de generación',
    CANCELLED: 'Cancelado',
    INTERRUPTED: 'Interrumpido'
  }[job.status];
}

function errorMessage(error: unknown, action: Action | undefined) {
  if (action?.kind === 'delete')
    return 'No se pudo confirmar la eliminación. Actualizá el historial y volvé a intentarlo si el video sigue allí.';
  if (isAxiosError(error)) {
    const code = error.response?.data?.code;
    if (code === 'BUSY')
      return 'Ya hay una generación en curso. Esperá a que finalice o cancelala antes de iniciar otra.';
    if (code === 'STALE_REVISION')
      return 'La versión guardada cambió. Actualizá el borrador antes de generar.';
    if (code === 'INVALID_RESOURCE')
      return 'Revisá los recursos de la composición antes de generar.';
    if (code === 'RENDER_UNAVAILABLE')
      return 'El motor de generación no está disponible. Revisá su configuración.';
    if (code === 'RENDER_RESULT_UNAVAILABLE' || error.response?.status === 410)
      return 'El archivo no está disponible o no supera la verificación de integridad.';
    if (code === 'RENDER_RESULT_NOT_APPROVED')
      return 'El resultado debe estar aprobado para descargarlo.';
    if (code === 'RENDER_RESULT_DELETION_PENDING')
      return 'El video está pendiente de eliminación.';
    if (code === 'ARCHIVED') return 'El proyecto está archivado.';
  }
  if (action?.kind === 'generate')
    return 'No se pudo confirmar el inicio. Consultá el historial antes de volver a generar.';
  if (action?.kind === 'cancel')
    return 'No se pudo confirmar la cancelación. Consultá el estado de la generación.';
  if (action?.kind === 'approve' || action?.kind === 'download')
    return 'No se pudo completar la descarga. Consultá el estado del resultado y volvé a intentarlo.';
  return 'No se pudo confirmar la revisión. Volvé a consultar el resultado.';
}

function VideoPreview({ entry }: { entry: ProductionRenderEntry }) {
  const [failed, setFailed] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const job = entry.job;
  if (entry.result) {
    return (
      <div className="flex min-h-48 flex-col items-center justify-center gap-2">
        <video
          ref={videoRef}
          className="max-h-[52dvh] w-auto max-w-full rounded-md bg-black"
          src={renderVideoUrl(job.id)}
          aria-label="Vista previa del video generado"
          controls
          playsInline
          preload="metadata"
          onError={() => setFailed(true)}
          onLoadedMetadata={() => setFailed(false)}
        />
        {failed && (
          <>
            <p role="alert" className="text-sm text-destructive">
              No se pudo reproducir el archivo. Comprobá la conexión y su
              disponibilidad.
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setFailed(false);
                videoRef.current?.load();
              }}
            >
              Reintentar reproducción
            </Button>
          </>
        )}
      </div>
    );
  }
  if (isActive(job)) {
    return (
      <div
        className="flex min-h-48 flex-col items-center justify-center gap-4 text-center"
        aria-live="polite"
      >
        <LoaderCircle
          className="size-8 animate-spin text-primary"
          aria-hidden="true"
        />
        <p className="font-medium">{statusLabel(entry)}</p>
        {job.errorCode === 'STOP_UNCONFIRMED' ? (
          <p className="text-sm text-destructive">
            No se pudo confirmar que el proceso haya terminado. Consultá su
            estado antes de iniciar otra generación.
          </p>
        ) : (
          <>
            <progress
              className="h-2 w-full max-w-64 accent-primary"
              aria-label="Progreso de generación"
              max={100}
              value={job.progress ?? undefined}
            />
            <p className="text-sm text-muted-foreground">
              {job.progress === null ? 'Procesando video…' : job.progress + '%'}
            </p>
            <p className="text-xs text-muted-foreground">
              Podés cerrar esta ventana. La generación continuará.
            </p>
          </>
        )}
      </div>
    );
  }
  return (
    <div className="flex min-h-48 flex-col items-center justify-center gap-2 text-center">
      <Film aria-hidden="true" className="size-8 text-muted-foreground" />
      <p className="font-medium">{statusLabel(entry)}</p>
      <p className="text-sm text-muted-foreground">
        {job.status === 'FAILED'
          ? job.errorCode === 'VERSION_UNAVAILABLE'
            ? 'La versión guardada no está disponible. Revisá la composición.'
            : 'No se pudo completar el video. Revisá los recursos y volvé a intentarlo.'
          : job.status === 'INTERRUPTED'
            ? 'La generación se interrumpió antes de finalizar. Podés iniciar otra.'
            : job.status === 'CANCELLED'
              ? 'Podés generar una nueva versión desde el editor.'
              : 'El archivo generado no está disponible. Podés volver a generarlo desde el editor.'}
      </p>
    </div>
  );
}

function downloadFromBrowser(url: string) {
  const link = document.createElement('a');
  link.href = url;
  link.download = '';
  document.body.append(link);
  link.click();
  link.remove();
}

export function EditorRenderActions({
  initialJobId,
  productionId,
  contentType,
  revision,
  canGenerate
}: Props) {
  const [open, setOpen] = useState(initialJobId !== undefined);
  const [openedOnce, setOpenedOnce] = useState(initialJobId !== undefined);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialJobId ?? null
  );
  const lock = useRef(false);
  const queryClient = useQueryClient();
  const key = ['production-render-history', productionId] as const;
  const history = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => getRenderHistory(productionId, signal),
    enabled: openedOnce,
    retry: false,
    refetchInterval: (query) =>
      query.state.data?.some((entry) => isActive(entry.job)) ? 1000 : false,
    refetchIntervalInBackground: true
  });
  const active = history.data?.find((entry) => isActive(entry.job));
  const selected = selectedId
    ? history.data?.find((entry) => entry.job.id === selectedId)
    : (active ?? history.data?.[0]);

  const operation = useMutation({
    mutationFn: async (action: Action) => {
      if (action.kind === 'generate') {
        const job = await generateVideo(productionId, action.revision);
        return job.id;
      }
      if (action.kind === 'delete') await deleteVideo(action.id);
      if (action.kind === 'cancel') await cancelVideo(productionId, action.id);
      if (action.kind === 'reject')
        await reviewVideo(productionId, action.id, { status: 'REJECTED' });
      if (action.kind === 'approve') {
        const entry = await reviewVideo(productionId, action.id, {
          status: 'APPROVED'
        });
        if (!entry.result) throw new Error('Missing approved result');
      }
      if (action.kind === 'approve' || action.kind === 'download')
        downloadFromBrowser(await prepareVideoDownload(action.id));
      return action.id;
    },
    onSuccess: (id, action) => {
      if (action.kind === 'generate') setSelectedId(id);
      if (action.kind === 'delete') {
        queryClient.setQueryData<ProductionRenderEntry[]>(key, (entries) =>
          entries?.filter((entry) => entry.job.id !== id)
        );
        setSelectedId(null);
      }
    },
    onSettled: async (_data, _error, action) => {
      await queryClient.invalidateQueries({ queryKey: key, exact: true });
      if (action.kind === 'delete')
        await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      lock.current = false;
    },
    retry: false
  });

  const busy = operation.isPending;
  const missingRequested =
    initialJobId !== undefined &&
    selectedId === initialJobId &&
    history.isSuccess &&
    !selected;
  const waitingForEntry = selectedId !== null && !selected && !missingRequested;
  const generationDisabled =
    !canGenerate ||
    revision === null ||
    !!active ||
    busy ||
    waitingForEntry ||
    history.isError ||
    (openedOnce && !history.data);
  const generateHint =
    !canGenerate || revision === null
      ? 'Guardá los cambios antes de generar un video.'
      : active
        ? 'Ya hay una generación en curso.'
        : history.isError
          ? 'Consultá los resultados antes de volver a generar.'
          : 'Generar video a partir de la versión guardada';

  function changeOpen(next: boolean) {
    setOpen(next);
    if (next) {
      if (openedOnce) void history.refetch();
      setOpenedOnce(true);
    }
  }
  function run(action: Action) {
    if (lock.current) return;
    lock.current = true;
    operation.mutate(action);
  }
  function generate() {
    if (generationDisabled || revision === null || lock.current) return;
    setSelectedId(null);
    changeOpen(true);
    run({ kind: 'generate', revision });
  }
  const starting = busy && operation.variables?.kind === 'generate';
  const deleting = busy && operation.variables?.kind === 'delete';
  const blocked = busy || history.isError;
  const result = selected?.result;
  const approved = selected?.review?.status === 'APPROVED';
  const rejected = selected?.review?.status === 'REJECTED';

  return (
    <Dialog.Root open={open} onOpenChange={changeOpen}>
      <div
        role="group"
        aria-label="Generación y resultados"
        className="flex shrink-0 items-center gap-2 border-l pl-3"
      >
        <Dialog.Trigger asChild>
          <Button type="button" variant="outline" size="sm">
            <History aria-hidden="true" /> Videos generados
          </Button>
        </Dialog.Trigger>
        <span title={generateHint}>
          <Button
            type="button"
            size="sm"
            disabled={generationDisabled}
            onClick={generate}
          >
            {active || starting ? (
              <LoaderCircle aria-hidden="true" className="animate-spin" />
            ) : (
              <Film aria-hidden="true" />
            )}
            {active || starting ? 'Generando…' : 'Generar video'}
          </Button>
        </span>
      </div>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/35 backdrop-blur-sm" />
        <Dialog.Content className="fixed top-1/2 left-1/2 z-50 flex max-h-[90dvh] w-[calc(100%-2rem)] max-w-5xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border bg-card text-card-foreground shadow-2xl outline-none">
          <header className="flex shrink-0 items-start justify-between gap-3 border-b p-4">
            <div>
              <Dialog.Title className="text-base font-semibold">
                Videos generados
              </Dialog.Title>
              <Dialog.Description className="sr-only">
                Historial, reproducción, revisión y descarga de videos
                generados.
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button
                size="icon-sm"
                variant="ghost"
                aria-label="Cerrar resultados"
              >
                <X aria-hidden="true" />
              </Button>
            </Dialog.Close>
          </header>
          {history.isError && (
            <div className="flex flex-wrap items-center gap-2 border-b p-3 text-sm">
              <p role="alert" className="text-destructive">
                No se pudo actualizar el historial. El estado puede estar
                desactualizado.
              </p>
              <Button
                variant="outline"
                size="sm"
                disabled={history.isFetching || busy}
                onClick={() => void history.refetch()}
              >
                Actualizar resultados
              </Button>
            </div>
          )}
          {operation.isError && (
            <p role="alert" className="border-b p-3 text-sm text-destructive">
              {errorMessage(operation.error, operation.variables)}
            </p>
          )}
          <div className="grid min-h-0 flex-1 overflow-y-auto md:grid-cols-[12rem_minmax(0,1fr)_13rem]">
            <aside className="min-w-0 border-b p-3 md:border-r md:border-b-0">
              <h3 className="mb-3 text-sm font-medium">Videos</h3>
              <div className="flex max-h-40 flex-col gap-2 overflow-y-auto md:max-h-[60dvh]">
                {history.data?.map((entry) => (
                  <button
                    type="button"
                    key={entry.job.id}
                    aria-pressed={
                      selected?.job.id === entry.job.id && !starting
                    }
                    disabled={starting || busy}
                    className="rounded-lg border p-3 text-left text-sm hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring aria-pressed:border-primary aria-pressed:bg-primary/10"
                    onClick={() => {
                      operation.reset();
                      setSelectedId(entry.job.id);
                    }}
                  >
                    <span className="block font-medium">
                      {formatGeneratedVideoName(
                        contentType,
                        entry.generationNumber
                      )}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {new Date(entry.job.createdAt).toLocaleString('es-AR', {
                        dateStyle: 'short',
                        timeStyle: 'short'
                      })}
                    </span>
                    <span className="mt-1 block text-xs">
                      {statusLabel(entry)}
                      {isActive(entry.job) && entry.job.progress !== null
                        ? ' · ' + entry.job.progress + '%'
                        : ''}
                    </span>
                  </button>
                ))}
                {history.isFetching && !history.data && (
                  <p className="text-sm text-muted-foreground">
                    Cargando historial…
                  </p>
                )}
                {history.data?.length === 0 && (
                  <p className="text-sm text-muted-foreground">
                    Todavía no hay videos generados.
                  </p>
                )}
              </div>
            </aside>
            <main className="flex min-h-60 min-w-0 flex-col justify-center p-4">
              {deleting ? (
                <p
                  role="status"
                  className="text-center text-sm text-muted-foreground"
                >
                  Eliminando video.
                </p>
              ) : selected?.deletionPending ? (
                <p className="text-center text-sm text-muted-foreground">
                  La eliminación no se ha completado. Volvé a intentarlo para
                  quitar el video y sus archivos.
                </p>
              ) : starting || waitingForEntry ? (
                <div
                  className="flex flex-col items-center gap-3 text-center"
                  role="status"
                >
                  <LoaderCircle
                    className="size-8 animate-spin text-primary"
                    aria-hidden="true"
                  />
                  <p>
                    {starting
                      ? 'Iniciando generación…'
                      : 'Consultando la nueva generación…'}
                  </p>
                </div>
              ) : missingRequested ? (
                <p
                  role="alert"
                  className="text-center text-sm text-destructive"
                >
                  No se encontró la generación solicitada. Seleccioná otro
                  resultado del historial.
                </p>
              ) : selected ? (
                <VideoPreview key={selected.job.id} entry={selected} />
              ) : (
                <p className="text-center text-sm text-muted-foreground">
                  Los videos generados aparecerán aquí.
                </p>
              )}
            </main>
            <aside className="min-w-0 border-t p-4 md:border-t-0 md:border-l">
              {!starting && selected && (
                <>
                  <h3 className="font-medium">
                    {formatGeneratedVideoName(
                      contentType,
                      selected.generationNumber
                    )}
                  </h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {statusLabel(selected)}
                  </p>
                  <dl className="mt-4 space-y-3 border-t pt-3 text-sm">
                    {result && (
                      <>
                        <div>
                          <dt className="text-xs text-muted-foreground">
                            Formato
                          </dt>
                          <dd>{result.format}</dd>
                        </div>
                        <div>
                          <dt className="text-xs text-muted-foreground">
                            Resolución
                          </dt>
                          <dd>
                            {result.canvas.width} × {result.canvas.height}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs text-muted-foreground">
                            Duración
                          </dt>
                          <dd>
                            {(result.durationMs / 1000).toLocaleString('es-AR')}{' '}
                            s
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs text-muted-foreground">
                            Fotogramas
                          </dt>
                          <dd>{result.fps} FPS</dd>
                        </div>
                        <div>
                          <dt className="text-xs text-muted-foreground">
                            Revisión
                          </dt>
                          <dd>
                            {approved
                              ? 'Aprobado'
                              : rejected
                                ? 'Rechazado'
                                : 'Pendiente de aprobación'}
                          </dd>
                        </div>
                      </>
                    )}
                  </dl>
                </>
              )}
            </aside>
          </div>
          <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t p-4">
            {busy && !starting && (
              <span
                role="status"
                className="mr-auto text-sm text-muted-foreground"
              >
                Procesando solicitud…
              </span>
            )}
            {!starting && selected && isActive(selected.job) && (
              <Button
                variant="outline"
                disabled={
                  busy ||
                  (!!selected.job.cancellationRequestedAt &&
                    selected.job.errorCode !== 'STOP_UNCONFIRMED')
                }
                onClick={() => run({ kind: 'cancel', id: selected.job.id })}
              >
                {selected.job.errorCode === 'STOP_UNCONFIRMED'
                  ? 'Reintentar cancelación'
                  : 'Cancelar generación'}
              </Button>
            )}
            {!starting && selected && rejected && (
              <Popover.Root key={selected.job.id}>
                <Popover.Trigger asChild>
                  <Button variant="destructive" disabled={blocked}>
                    <Trash2 aria-hidden="true" />{' '}
                    {selected.deletionPending
                      ? 'Reintentar eliminación'
                      : 'Eliminar video'}
                  </Button>
                </Popover.Trigger>
                <Popover.Portal>
                  <Popover.Content
                    side="top"
                    align="end"
                    sideOffset={8}
                    className="z-[60] w-72 rounded-lg border bg-popover p-2 text-popover-foreground shadow-lg outline-none"
                  >
                    <ContextualDeleteConfirmation
                      title={`¿Eliminar ${formatGeneratedVideoName(contentType, selected.generationNumber)}?`}
                      description="Se eliminará el video del historial y del disco. Tu contenido y sus archivos de origen se conservarán. Esta acción no se puede deshacer."
                      confirmLabel="Eliminar definitivamente"
                      canConfirm={!blocked}
                      onConfirm={() =>
                        run({ kind: 'delete', id: selected.job.id })
                      }
                    />
                  </Popover.Content>
                </Popover.Portal>
              </Popover.Root>
            )}
            {!starting && selected && result && !selected.deletionPending && (
              <>
                {!rejected && (
                  <Button
                    variant="outline"
                    disabled={blocked}
                    onClick={() => run({ kind: 'reject', id: selected.job.id })}
                  >
                    <X aria-hidden="true" /> Rechazar
                  </Button>
                )}
                <Button
                  disabled={blocked}
                  onClick={() =>
                    run({
                      kind: approved ? 'download' : 'approve',
                      id: selected.job.id
                    })
                  }
                >
                  {approved ? (
                    <Download aria-hidden="true" />
                  ) : (
                    <Check aria-hidden="true" />
                  )}
                  {approved ? 'Descargar video' : 'Aprobar y descargar'}
                </Button>
              </>
            )}
            {!starting &&
              (!selected || (!isActive(selected.job) && !result)) && (
                <Dialog.Close asChild>
                  <Button variant="outline">Cerrar</Button>
                </Dialog.Close>
              )}
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
