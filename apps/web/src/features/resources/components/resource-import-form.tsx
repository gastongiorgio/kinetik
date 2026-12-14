import { useRef, useState, type FormEvent } from 'react';

import {
  mediaAssetUploadMetadataSchema,
  type MediaAsset,
  type MediaAssetScope,
  type Project
} from '@kinetik/contracts';

import { Upload } from 'lucide-react';

import { Button } from '@/components/ui/button';

import {
  useImportMediaAsset,
  useMediaImportCapabilities
} from '../hooks/use-resources';

import {
  formatResourceSize,
  getResourceErrorMessage,
  resourceFieldClassName
} from '../resource-presentation';

interface ResourceImportFormProps {
  projects: Project[];
  projectsAvailable: boolean;
  onImported: (asset: MediaAsset) => void;
  editorContext?: {
    projectId: string;
    productionId: string;
  };
  onImportingChange?: (importing: boolean) => void;
}

export function ResourceImportForm({
  projects,
  projectsAvailable,
  onImported,
  editorContext,
  onImportingChange
}: ResourceImportFormProps) {
  const mutation = useImportMediaAsset();
  const capabilities = useMediaImportCapabilities();

  const inputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [licenseInfo, setLicenseInfo] = useState('');
  const [projectId, setProjectId] = useState('');

  const [editorScope, setEditorScope] =
    useState<MediaAssetScope['type']>('PRODUCTION');
  const [validationError, setValidationError] = useState<string | null>(null);

  const [progress, setProgress] = useState<number | null>(null);

  const activeProjects = projects.filter(
    (project) => project.status === 'ACTIVE'
  );

  const validScope =
    editorContext !== undefined ||
    projectId === '' ||
    (projectsAvailable &&
      activeProjects.some((project) => project.id === projectId));

  const scope: MediaAssetScope = editorContext
    ? editorScope === 'PRODUCTION'
      ? {
          type: 'PRODUCTION',
          projectId: editorContext.projectId,
          productionId: editorContext.productionId
        }
      : editorScope === 'PROJECT'
        ? {
            type: 'PROJECT',
            projectId: editorContext.projectId
          }
        : {
            type: 'GLOBAL'
          }
    : projectId
      ? {
          type: 'PROJECT',
          projectId
        }
      : {
          type: 'GLOBAL'
        };

  function selectFile(nextFile: File | null) {
    setFile(nextFile);
    setValidationError(null);
    mutation.reset();

    if (nextFile && !name.trim()) {
      setName(
        nextFile.name
          .replace(/\.[^.]+$/, '')
          .trim()
          .slice(0, 120)
      );
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (mutation.isPending) {
      return;
    }

    mutation.reset();
    setValidationError(null);

    if (!file) {
      setValidationError('Seleccioná un archivo multimedia.');
      return;
    }

    if (file.size === 0) {
      setValidationError('El archivo multimedia está vacío.');
      return;
    }

    if (!capabilities.isSuccess || capabilities.isFetching) {
      setValidationError('No se pudo confirmar el límite de importación.');
      return;
    }

    if (file.size > capabilities.data.maxImportBytes) {
      setValidationError(
        `El archivo supera el tamaño máximo permitido de ${formatResourceSize(capabilities.data.maxImportBytes)}.`
      );
      return;
    }

    if (!validScope) {
      setValidationError('Seleccioná un proyecto activo o el ámbito global.');
      return;
    }

    const result = mediaAssetUploadMetadataSchema.safeParse({
      name,
      description: description.trim() || null,
      licenseInfo: licenseInfo.trim() || null,
      originalFileName: file.name,
      scope
    });

    if (!result.success) {
      setValidationError(
        'Revisá el nombre, los metadatos y el archivo seleccionado.'
      );
      return;
    }

    const { originalFileName, ...input } = result.data;

    if (originalFileName !== file.name) {
      setValidationError('El nombre del archivo no es válido.');
      return;
    }

    setProgress(null);
    onImportingChange?.(true);

    try {
      const imported = await mutation.mutateAsync({
        input,
        file,
        options: {
          onUploadProgress: (event) => {
            if (event.total && event.total > 0) {
              setProgress(
                Math.min(100, Math.floor((event.loaded / event.total) * 100))
              );
            }
          }
        }
      });

      setFile(null);
      setName('');
      setDescription('');
      setLicenseInfo('');

      if (inputRef.current) {
        inputRef.current.value = '';
      }

      onImported(imported);
    } catch {
      // La mutación conserva el error y los datos del formulario.
    } finally {
      onImportingChange?.(false);
    }
  }

  const optionalMetadata = (
    <>
      <div className="space-y-2">
        <label htmlFor="resource-description" className="font-medium">
          Descripción (opcional)
        </label>

        <textarea
          id="resource-description"
          value={description}
          rows={3}
          maxLength={2000}
          onChange={(event) => setDescription(event.target.value)}
          className={`${resourceFieldClassName} resize-y`}
        />
      </div>

      {!editorContext && (
        <div className="space-y-2">
          <label htmlFor="resource-license" className="font-medium">
            Licencia y origen (opcional)
          </label>

          <textarea
            id="resource-license"
            value={licenseInfo}
            rows={3}
            maxLength={2000}
            onChange={(event) => setLicenseInfo(event.target.value)}
            placeholder="Ej. Creación propia o licencia de uso"
            className={`${resourceFieldClassName} resize-y`}
          />
        </div>
      )}
    </>
  );

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className={editorContext ? 'space-y-3 text-sm' : 'space-y-4'}
    >
      {capabilities.isError ? (
        <div className="space-y-2 rounded-lg border border-destructive/30 p-3">
          <p role="alert" className="text-sm text-destructive">
            No se pudo consultar el límite de importación.
          </p>

          <Button
            type="button"
            variant="outline"
            disabled={capabilities.isFetching}
            onClick={() => void capabilities.refetch()}
          >
            Reintentar capacidades
          </Button>
        </div>
      ) : capabilities.isSuccess ? (
        <p className="text-sm text-muted-foreground">
          Tamaño máximo por archivo:{' '}
          <strong>
            {formatResourceSize(capabilities.data.maxImportBytes)}
          </strong>
        </p>
      ) : (
        <p role="status" className="text-sm text-muted-foreground">
          Consultando límite de importación...
        </p>
      )}

      <fieldset
        disabled={mutation.isPending}
        className={
          editorContext ? 'flex flex-col gap-3' : 'grid gap-4 md:grid-cols-2'
        }
      >
        <div className="space-y-2 md:col-span-2">
          <label htmlFor="resource-file" className="font-medium">
            Archivo multimedia
          </label>

          <input
            ref={inputRef}
            id="resource-file"
            type="file"
            accept=".png,.jpg,.jpeg,.webp,.mp4,.mp3,.wav,.m4a"
            onChange={(event) => selectFile(event.target.files?.[0] ?? null)}
            className={`${resourceFieldClassName} file:mr-3 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-2 file:text-foreground`}
          />

          <p className="text-xs text-muted-foreground">
            PNG, JPEG y WebP. MP4 con H.264 y audio AAC o sin audio. MP3, WAV y
            M4A (AAC). El contenido real será validado por Kinetik.
          </p>

          {file && (
            <p className="text-sm wrap-break-word">
              {file.name} · {formatResourceSize(file.size)}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <label htmlFor="resource-name" className="font-medium">
            Nombre del recurso
          </label>

          <input
            id="resource-name"
            value={name}
            maxLength={120}
            onChange={(event) => setName(event.target.value)}
            className={resourceFieldClassName}
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="resource-import-scope" className="font-medium">
            Guardar en
          </label>

          {editorContext ? (
            <>
              <select
                id="resource-import-scope"
                value={editorScope}
                className={resourceFieldClassName}
                onChange={(event) => {
                  const value = event.target.value;

                  if (
                    value === 'GLOBAL' ||
                    value === 'PROJECT' ||
                    value === 'PRODUCTION'
                  ) {
                    setEditorScope(value);
                  }
                }}
              >
                <option value="PRODUCTION">Solo este contenido</option>
                <option value="PROJECT">Proyecto actual</option>
                <option value="GLOBAL">Biblioteca global</option>
              </select>

              <p className="text-xs text-muted-foreground">
                {editorScope === 'PRODUCTION'
                  ? 'Disponible únicamente para este contenido.'
                  : editorScope === 'PROJECT'
                    ? 'Disponible para los contenidos de este proyecto.'
                    : 'Disponible para todos los proyectos de Kinetik.'}
              </p>
            </>
          ) : (
            <>
              <select
                id="resource-import-scope"
                value={projectId}
                onChange={(event) => setProjectId(event.target.value)}
                className={resourceFieldClassName}
              >
                <option value="">Biblioteca global</option>

                {activeProjects.map((project) => (
                  <option
                    key={project.id}
                    value={project.id}
                    disabled={!projectsAvailable}
                  >
                    {project.name}
                  </option>
                ))}
              </select>

              <p className="text-xs text-muted-foreground">
                {projectId
                  ? 'Este recurso pertenecerá al proyecto seleccionado.'
                  : 'Este recurso estará disponible para todos los proyectos.'}
              </p>
            </>
          )}
        </div>

        {editorContext ? (
          <details className="rounded-lg border bg-field-surface p-2.5">
            <summary className="cursor-pointer select-none text-xs font-medium">
              Información adicional
            </summary>

            <div className="mt-3 space-y-3">{optionalMetadata}</div>
          </details>
        ) : (
          optionalMetadata
        )}
        <Button
          type="submit"
          disabled={
            !validScope ||
            mutation.isPending ||
            !capabilities.isSuccess ||
            capabilities.isFetching
          }
          className="min-h-10 md:col-span-2"
        >
          <Upload aria-hidden="true" />
          {mutation.isPending ? 'Importando...' : 'Importar archivo'}
        </Button>
      </fieldset>

      {mutation.isPending && (
        <div className="space-y-2">
          <p role="status" className="text-sm text-muted-foreground">
            {progress === 100
              ? 'Archivo enviado. Validando y guardando...'
              : progress === null
                ? 'Enviando archivo...'
                : `Enviando archivo: ${progress}%`}
          </p>

          <progress
            aria-label="Progreso de transferencia"
            max={100}
            value={progress ?? undefined}
            className="h-2 w-full accent-primary"
          />
        </div>
      )}

      {validationError && (
        <p role="alert" className="text-sm text-destructive">
          {validationError}
        </p>
      )}

      {mutation.isError && (
        <p role="alert" className="text-sm text-destructive">
          {getResourceErrorMessage(
            mutation.error,
            'No se pudo confirmar la importación. Actualizá la biblioteca antes de volver a intentarlo.'
          )}
        </p>
      )}

      {mutation.isSuccess && (
        <p role="status" className="text-sm text-success">
          Recurso importado correctamente.
        </p>
      )}
    </form>
  );
}
