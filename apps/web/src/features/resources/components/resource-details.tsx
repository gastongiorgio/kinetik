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
          No pudimos abrir la vista previa.
        </p>

        <Button
          type="button"
          variant="outline"
          onClick={() => setFailed(false)}
        >
          Volver a intentar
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

  const scopeLabel =
    asset.scope.type === 'GLOBAL'
      ? 'Todos los proyectos'
      : asset.scope.type === 'PRODUCTION'
        ? 'Solo un contenido'
        : getResourceScopeLabel(asset.scope, projects);

  const fields = [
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
    }
  ];

  const technicalFields = [
    {
      label: 'Archivo original',
      value: file.originalFileName
    }
  ];

  if (metadata.mediaType !== 'AUDIO') {
    fields.push({
      label: 'Resolución',
      value: `${metadata.width} × ${metadata.height} px`
    });
  }

  if (metadata.mediaType === 'IMAGE') {
    technicalFields.push({
      label: 'Canal alfa',
      value: metadata.hasAlpha ? 'Sí' : 'No'
    });
  }

  if (metadata.mediaType !== 'IMAGE') {
    const duration =
      metadata.durationMs < 60_000
        ? new Intl.NumberFormat('es-AR', {
            style: 'unit',
            unit: 'second',
            unitDisplay: 'long',
            maximumFractionDigits: 2
          }).format(metadata.durationMs / 1000)
        : `${formatResourceDuration(metadata.durationMs)} min`;

    fields.push({
      label: 'Duración',
      value: duration
    });

    technicalFields.push({
      label: 'Códec de audio',
      value: metadata.audioCodec ?? 'Sin audio'
    });
  }

  if (metadata.mediaType === 'VIDEO') {
    technicalFields.push({
      label: 'Códec de video',
      value: metadata.videoCodec
    });
  }

  if (metadata.mediaType === 'AUDIO') {
    technicalFields.push(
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

  fields.push(
    {
      label: 'Disponible en',
      value: scopeLabel
    },
    {
      label: 'Añadido',
      value: new Intl.DateTimeFormat('es-AR', {
        dateStyle: 'medium'
      }).format(new Date(asset.createdAt))
    }
  );

  technicalFields.push(
    {
      label: 'Identificador del recurso',
      value: asset.id
    },
    {
      label: 'Identificador del archivo',
      value: file.id
    },
    {
      label: 'SHA-256',
      value: file.checksum
    }
  );

  return (
    <>
      <dl className="space-y-2.5 text-xs">
        {fields.map(({ label, value }) => (
          <div key={label} className="flex items-start justify-between gap-3">
            <dt className="shrink-0 text-muted-foreground">{label}</dt>

            <dd className="min-w-0 text-right font-medium wrap-break-word">
              {value}
            </dd>
          </div>
        ))}
      </dl>

      {asset.description && (
        <div className="space-y-1 border-t pt-3">
          <h3 className="text-xs text-muted-foreground">Descripción</h3>

          <p className="text-sm wrap-break-word whitespace-pre-wrap">
            {asset.description}
          </p>
        </div>
      )}

      <div className="space-y-1 border-t pt-3">
        <h3 className="text-xs text-muted-foreground">Licencia y origen</h3>

        <p className="text-sm wrap-break-word whitespace-pre-wrap">
          {asset.licenseInfo ?? 'Sin información'}
        </p>
      </div>

      <details className="space-y-3 border-t pt-3">
        <summary className="cursor-pointer text-sm font-medium">
          Información técnica
        </summary>

        <dl className="space-y-3 text-xs">
          {technicalFields.map(({ label, value }) => (
            <div key={label} className="space-y-1">
              <dt className="text-muted-foreground">{label}</dt>

              <dd className="wrap-break-word">{value}</dd>
            </div>
          ))}
        </dl>
      </details>
    </>
  );
}

export function ResourceDetails({
  id,
  projects,
  projectsAvailable,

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
      aria-label="Detalles del archivo"
      className="workspace-panel flex min-w-0 flex-col gap-3 rounded-xl border bg-card p-3 desktop:h-full desktop:min-h-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="min-w-0 text-base font-semibold wrap-break-word">
          {asset?.name ?? 'Detalles del archivo'}
        </h2>
      </div>

      {resource.isError ? (
        <div className="space-y-3">
          <p role="alert" className="text-sm text-destructive">
            No pudimos abrir el archivo.
          </p>

          <Button
            type="button"
            variant="outline"
            disabled={resource.isFetching}
            onClick={() => void resource.refetch()}
          >
            Volver a intentar
          </Button>
        </div>
      ) : !asset ? (
        <p role="status" className="text-muted-foreground">
          Cargando archivo...
        </p>
      ) : (
        <>
          <div className="grid min-w-0 gap-3 desktop:min-h-0 desktop:flex-1 desktop:grid-cols-[minmax(0,1fr)_minmax(0,16rem)] desktop:grid-rows-[minmax(0,1fr)] desktop-wide:grid-cols-[minmax(0,1fr)_minmax(0,18rem)]">
            <div className="flex min-w-0 flex-col gap-2 desktop:min-h-0">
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
                  El archivo fue eliminado. Podés consultar sus detalles.
                </p>
              )}

              {confirming && asset.file.availability === 'AVAILABLE' && (
                <div className="flex min-h-24 flex-1 items-center justify-center rounded-lg bg-canvas p-3 text-center text-xs text-muted-foreground">
                  Vista previa detenida durante la confirmación de eliminación.
                </div>
              )}
            </div>

            <div className="flex min-w-0 flex-col gap-3 border-t pt-3 desktop:min-h-0 desktop:border-t-0 desktop:border-l desktop:pt-0 desktop:pl-3">
              <h3 className="shrink-0 text-sm font-semibold">
                Detalles del archivo
              </h3>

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
                      El archivo se eliminará de Kinetik y no podrás
                      recuperarlo. Tu archivo original no se modificará. Si
                      algún contenido lo utiliza, tendrás que reemplazarlo.
                    </p>

                    {!canDelete && !deletion.isPending ? (
                      <p role="status" className="text-sm text-warning">
                        Esperando una confirmación del estado del recurso.
                      </p>
                    ) : impact.isError ? (
                      <>
                        <p role="alert" className="text-sm text-destructive">
                          No pudimos comprobar dónde se usa este archivo.
                        </p>

                        <Button
                          type="button"
                          variant="outline"
                          disabled={impact.isFetching}
                          onClick={() => void impact.refetch()}
                        >
                          Volver a intentar
                        </Button>
                      </>
                    ) : impact.isFetching || !impact.data ? (
                      <p
                        role="status"
                        className="text-sm text-muted-foreground"
                      >
                        Buscando dónde se utiliza este archivo...
                      </p>
                    ) : (
                      <div className="space-y-2">
                        <p className="text-sm font-medium">
                          Contenidos que usan este archivo:{' '}
                          {impact.data.drafts.length}
                        </p>

                        {impact.data.drafts.length > 0 ? (
                          <ul className="max-h-48 list-disc space-y-1 overflow-auto pl-5 text-sm text-warning">
                            {impact.data.drafts.map((draft) => (
                              <li key={draft.productionId}>
                                {draft.productionName}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-sm text-muted-foreground">
                            Ningún contenido guardado utiliza este archivo.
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
                    Archivo eliminado.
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
                      : 'Eliminar archivo'}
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
