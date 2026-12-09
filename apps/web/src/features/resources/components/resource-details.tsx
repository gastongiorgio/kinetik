import { useState } from 'react';

import type { MediaAsset, Project } from '@kinetik/contracts';

import { Trash2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { getMediaAssetContentUrl } from '@/lib/api/resources';

import {
  useDeleteMediaAsset,
  useMediaAsset,
  useMediaAssetDeletionImpact
} from '../hooks/use-resources';

import {
  formatResourceDuration,
  formatResourceSize,
  getResourceErrorMessage,
  getResourceScopeLabel,
  mediaTypeLabels
} from '../resource-presentation';

interface ResourceDetailsProps {
  id: string;
  projects: Project[];
  projectsAvailable: boolean;
  onClear: () => void;
  onDeletionStarted: (id: string) => void;
  onDeleted: (id: string) => void;
}

function ResourcePreview({ asset }: { asset: MediaAsset }) {
  const [failed, setFailed] = useState(false);

  const url = getMediaAssetContentUrl(asset.id);
  const { metadata } = asset.file;

  if (failed) {
    return (
      <div className="space-y-3 rounded-lg border bg-muted p-4">
        <p role="alert" className="text-sm text-destructive">
          No se pudo reproducir o visualizar este archivo.
        </p>

        <Button
          type="button"
          variant="outline"
          onClick={() => setFailed(false)}
        >
          Reintentar vista previa
        </Button>
      </div>
    );
  }

  return (
    <div className="workspace-preview flex min-h-24 items-center justify-center overflow-hidden rounded-lg bg-canvas p-2 desktop:relative desktop:min-h-0 desktop:flex-1">
      {metadata.mediaType === 'IMAGE' ? (
        <img
          src={url}
          alt={`Vista previa de ${asset.name}`}
          onError={() => setFailed(true)}
          className="max-h-80 max-w-full object-contain desktop:absolute desktop:inset-0 desktop:size-full desktop:max-h-none desktop:p-2"
        />
      ) : metadata.mediaType === 'VIDEO' ? (
        <video
          src={url}
          aria-label={`Video de ${asset.name}`}
          controls
          playsInline
          preload="metadata"
          onError={() => setFailed(true)}
          className="max-h-80 w-full object-contain desktop:absolute desktop:inset-0 desktop:size-full desktop:max-h-none desktop:p-2"
        />
      ) : (
        <audio
          src={url}
          aria-label={`Audio de ${asset.name}`}
          controls
          preload="metadata"
          onError={() => setFailed(true)}
          className="w-full"
        />
      )}
    </div>
  );
}

function ResourceMetadata({
  asset,
  projects
}: {
  asset: MediaAsset;
  projects: Project[];
}) {
  const { file } = asset;
  const { metadata } = file;

  const fields: Array<{
    label: string;
    value: string;
  }> = [
    {
      label: 'Archivo original',
      value: file.originalFileName
    },
    {
      label: 'Tipo',
      value: mediaTypeLabels[metadata.mediaType]
    },
    {
      label: 'Formato',
      value: metadata.format
    },
    {
      label: 'Tamaño',
      value: formatResourceSize(file.sizeBytes)
    },
    {
      label: 'Ámbito',
      value: getResourceScopeLabel(asset.scope, projects)
    }
  ];

  if (metadata.mediaType !== 'AUDIO') {
    fields.push({
      label: 'Resolución',
      value: `${metadata.width} × ${metadata.height} px`
    });
  }

  if (metadata.mediaType === 'IMAGE') {
    fields.push({
      label: 'Canal alfa',
      value: metadata.hasAlpha ? 'Sí' : 'No'
    });
  }

  if (metadata.mediaType !== 'IMAGE') {
    fields.push(
      {
        label: 'Duración',
        value: formatResourceDuration(metadata.durationMs)
      },
      {
        label: 'Códec de audio',
        value: metadata.audioCodec ?? 'Sin audio'
      }
    );
  }

  if (metadata.mediaType === 'VIDEO') {
    fields.push({
      label: 'Códec de video',
      value: metadata.videoCodec
    });
  }

  if (metadata.mediaType === 'AUDIO') {
    fields.push(
      {
        label: 'Frecuencia de muestreo',
        value: `${metadata.sampleRate} Hz`
      },
      {
        label: 'Canales',
        value: String(metadata.channels)
      }
    );
  }

  return (
    <>
      <dl className="space-y-2 text-xs">
        {fields.map(({ label, value }) => (
          <div
            key={label}
            className="flex flex-wrap justify-between gap-x-3 gap-y-1"
          >
            <dt className="text-muted-foreground">{label}</dt>

            <dd className="min-w-0 max-w-full wrap-break-word font-medium">
              {value}
            </dd>
          </div>
        ))}
      </dl>

      {asset.description && (
        <div className="space-y-1">
          <h3 className="text-xs text-muted-foreground">Descripción</h3>

          <p className="text-sm wrap-break-word whitespace-pre-wrap">
            {asset.description}
          </p>
        </div>
      )}

      <div className="space-y-1">
        <h3 className="text-xs text-muted-foreground">Licencia y origen</h3>

        <p className="text-sm wrap-break-word whitespace-pre-wrap">
          {asset.licenseInfo ?? 'No especificados'}
        </p>
      </div>

      <details className="space-y-3 border-t pt-3">
        <summary className="cursor-pointer font-medium">
          Información de integridad
        </summary>

        <dl className="space-y-3 text-xs">
          <div>
            <dt className="text-muted-foreground">Identificador del recurso</dt>
            <dd className="font-mono wrap-break-word">{asset.id}</dd>
          </div>

          <div>
            <dt className="text-muted-foreground">Identificador del archivo</dt>
            <dd className="font-mono wrap-break-word">{file.id}</dd>
          </div>

          <div>
            <dt className="text-muted-foreground">SHA-256</dt>
            <dd className="font-mono break-all">{file.checksum}</dd>
          </div>
        </dl>
      </details>
    </>
  );
}

export function ResourceDetails({
  id,
  projects,
  projectsAvailable,
  onClear,
  onDeletionStarted,
  onDeleted
}: ResourceDetailsProps) {
  const resource = useMediaAsset(id);

  const deletion = useDeleteMediaAsset();

  const [confirming, setConfirming] = useState(false);

  const asset = resource.data;

  const associatedProject =
    asset && asset.scope.type !== 'GLOBAL'
      ? projects.find(
          (project) =>
            asset.scope.type !== 'GLOBAL' &&
            project.id === asset.scope.projectId
        )
      : undefined;

  const canDelete = Boolean(
    resource.isSuccess &&
    !resource.isFetching &&
    asset &&
    asset.file.availability !== 'DELETED' &&
    (asset.scope.type === 'GLOBAL' ||
      (projectsAvailable && associatedProject?.status === 'ACTIVE'))
  );

  const impact = useMediaAssetDeletionImpact(
    confirming && canDelete ? id : null
  );

  function requestDeletion() {
    deletion.reset();
    setConfirming(true);
  }

  async function confirmDeletion() {
    if (
      !canDelete ||
      !impact.isSuccess ||
      impact.isFetching ||
      deletion.isPending
    ) {
      return;
    }

    onDeletionStarted(id);

    try {
      await deletion.mutateAsync({
        id,
        confirmation: {
          confirmationToken: impact.data.confirmationToken
        }
      });

      setConfirming(false);
      onDeleted(id);
    } catch {
      // La mutación consulta nuevamente el estado persistido.
    }
  }

  return (
    <section
      aria-labelledby="resource-details-heading"
      className="workspace-panel flex min-w-0 flex-col gap-3 rounded-xl border bg-card p-3 desktop:h-full desktop:min-h-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="resource-details-heading" className="font-semibold">
          Recurso seleccionado
        </h2>

        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={deletion.isPending}
          onClick={onClear}
        >
          Quitar selección
        </Button>
      </div>

      {resource.isError ? (
        <div className="space-y-3">
          <p role="alert" className="text-sm text-destructive">
            No se pudo consultar el recurso.
          </p>

          <Button
            type="button"
            variant="outline"
            disabled={resource.isFetching}
            onClick={() => void resource.refetch()}
          >
            Reintentar consulta
          </Button>
        </div>
      ) : !asset ? (
        <p role="status" className="text-muted-foreground">
          Consultando recurso...
        </p>
      ) : (
        <>
          <div className="grid min-w-0 gap-3 desktop:min-h-0 desktop:flex-1 desktop:grid-cols-[minmax(0,1fr)_minmax(0,16rem)] desktop:grid-rows-[minmax(0,1fr)] desktop-wide:grid-cols-[minmax(0,1fr)_minmax(0,18rem)]">
            <div className="flex min-w-0 flex-col gap-2 desktop:min-h-0">
              <h3 className="shrink-0 text-sm font-semibold wrap-break-word">
                {asset.name}
              </h3>

              {asset.file.availability === 'AVAILABLE' && !confirming && (
                <ResourcePreview key={asset.file.id} asset={asset} />
              )}

              {asset.file.availability === 'DELETION_PENDING' && (
                <p
                  role="status"
                  className="rounded-lg border border-warning/30 bg-warning/10 p-3 text-warning"
                >
                  Eliminación pendiente. El recurso dejó de estar disponible.
                  Podés reintentar la eliminación.
                </p>
              )}

              {asset.file.availability === 'DELETED' && (
                <p role="status" className="rounded-lg border bg-muted p-3">
                  Archivo eliminado. Sus metadatos se conservan.
                </p>
              )}

              {confirming && asset.file.availability === 'AVAILABLE' && (
                <div className="flex min-h-24 flex-1 items-center justify-center rounded-lg bg-canvas p-3 text-center text-xs text-muted-foreground">
                  Vista previa detenida durante la confirmación de eliminación.
                </div>
              )}
            </div>

            <div className="flex min-w-0 flex-col gap-3 border-t pt-3 desktop:min-h-0 desktop:border-t-0 desktop:border-l desktop:pt-0 desktop:pl-3">
              <h3 className="shrink-0 text-sm font-semibold">Propiedades</h3>

              <div className="shrink-0 space-y-2">
                {associatedProject?.status === 'ARCHIVED' && (
                  <p className="text-sm text-warning">
                    El proyecto está archivado. El recurso solo está disponible
                    para consulta.
                  </p>
                )}
              </div>

              <div className="min-w-0 space-y-3 desktop:min-h-0 desktop:flex-1 desktop:overflow-y-auto desktop:pr-1">
                {confirming && asset.file.availability !== 'DELETED' && (
                  <section
                    aria-labelledby="resource-deletion-heading"
                    className="space-y-3 rounded-lg border border-destructive/30 p-3"
                  >
                    <h3
                      id="resource-deletion-heading"
                      className="font-semibold"
                    >
                      Confirmar eliminación
                    </h3>

                    <p className="text-sm">
                      Se eliminará definitivamente la copia gestionada por
                      Kinetik. No hay papelera de reciclaje. Tu archivo original
                      permanecerá intacto. Las producciones que utilicen este
                      recurso podrían necesitar que lo reemplaces.
                    </p>

                    {!canDelete && !deletion.isPending ? (
                      <p role="status" className="text-sm text-warning">
                        Esperando una confirmación del estado del recurso.
                      </p>
                    ) : impact.isError ? (
                      <>
                        <p role="alert" className="text-sm text-destructive">
                          No se pudo consultar el impacto de la eliminación.
                        </p>

                        <Button
                          type="button"
                          variant="outline"
                          disabled={impact.isFetching}
                          onClick={() => void impact.refetch()}
                        >
                          Reintentar impacto
                        </Button>
                      </>
                    ) : impact.isFetching || !impact.data ? (
                      <p
                        role="status"
                        className="text-sm text-muted-foreground"
                      >
                        Consultando borradores afectados...
                      </p>
                    ) : (
                      <div className="space-y-2">
                        <p className="text-sm font-medium">
                          Borradores afectados: {impact.data.drafts.length}
                        </p>

                        {impact.data.drafts.length > 0 ? (
                          <ul className="max-h-48 list-disc space-y-1 overflow-auto pl-5 text-sm text-warning">
                            {impact.data.drafts.map((draft) => (
                              <li key={draft.productionId}>
                                {draft.productionName} · revisión{' '}
                                {draft.revision}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-sm text-muted-foreground">
                            No se encontraron referencias en los borradores
                            actuales.
                          </p>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        disabled={deletion.isPending}
                        onClick={() => {
                          setConfirming(false);
                          deletion.reset();
                        }}
                      >
                        Cancelar
                      </Button>

                      <Button
                        type="button"
                        variant="destructive"
                        disabled={
                          !canDelete ||
                          !impact.isSuccess ||
                          impact.isFetching ||
                          deletion.isPending
                        }
                        onClick={() => void confirmDeletion()}
                      >
                        {deletion.isPending
                          ? 'Eliminando...'
                          : 'Confirmar eliminación'}
                      </Button>
                    </div>
                  </section>
                )}

                {deletion.isError && (
                  <p role="alert" className="text-sm text-destructive">
                    {getResourceErrorMessage(
                      deletion.error,
                      'No se pudo completar la eliminación. Consultá el estado actualizado antes de reintentar.'
                    )}
                  </p>
                )}

                {deletion.isSuccess && (
                  <p role="status" className="text-sm text-success">
                    Recurso eliminado correctamente.
                  </p>
                )}

                <ResourceMetadata asset={asset} projects={projects} />
              </div>
              <div className="shrink-0 border-t pt-3">
                {asset.file.availability !== 'DELETED' && !confirming && (
                  <Button
                    type="button"
                    variant="destructive"
                    disabled={!canDelete}
                    onClick={requestDeletion}
                    className="w-full"
                  >
                    <Trash2 aria-hidden="true" />

                    {asset.file.availability === 'DELETION_PENDING'
                      ? 'Retomar eliminación'
                      : 'Eliminar recurso'}
                  </Button>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
