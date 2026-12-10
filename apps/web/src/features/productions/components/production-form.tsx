import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  contentTypeSchema,
  createProductionSchema,
  type ContentType,
  type Production,
  type Project
} from '@kinetik/contracts';
import { Plus } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  useCheckExistingProductions,
  useCreateProduction
} from '../hooks/use-productions';
import {
  productionFieldClassName,
  productionTypes
} from '../production-presentation';

interface ProductionFormProps {
  initialProjectId?: string;
  focusCreation?: boolean;
  projects: Project[];
  projectsAvailable: boolean;
  onCreated: (production: Production) => void;
  onChecked: (projectId: string) => void;
}

type ProductionFormErrors = Partial<
  Record<'projectId' | 'name' | 'contentType', string>
>;

export function ProductionForm({
  initialProjectId = '',
  focusCreation = false,
  projects,
  projectsAvailable,
  onCreated,
  onChecked
}: ProductionFormProps) {
  const creation = useCreateProduction();
  const checkExistingProductions = useCheckExistingProductions();

  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState(false);
  const [checkMessage, setCheckMessage] = useState<string>();
  const [possibleDuplicate, setPossibleDuplicate] = useState(false);

  const [projectId, setProjectId] = useState(initialProjectId);

  const nameInputRef = useRef<HTMLInputElement>(null);
  const didFocusCreation = useRef(false);
  const [name, setName] = useState('');
  const [contentType, setContentType] = useState<ContentType>('REEL');

  const [errors, setErrors] = useState<ProductionFormErrors>({});

  const activeProjects = projects.filter(
    (project) => project.status === 'ACTIVE'
  );

  const selectedProjectId = activeProjects.some(
    (project) => project.id === projectId
  )
    ? projectId
    : '';

  const disabled =
    creation.isPending ||
    creation.isError ||
    checking ||
    !projectsAvailable ||
    activeProjects.length === 0;

  useEffect(() => {
    if (
      focusCreation &&
      !didFocusCreation.current &&
      !disabled &&
      selectedProjectId !== '' &&
      selectedProjectId === initialProjectId
    ) {
      nameInputRef.current?.focus();
      didFocusCreation.current = true;
    }
  }, [focusCreation, disabled, selectedProjectId, initialProjectId]);

  function clearFieldError(field: keyof ProductionFormErrors) {
    setCheckMessage(undefined);
    setPossibleDuplicate(false);

    setErrors((previous) => ({
      ...previous,
      [field]: undefined
    }));

    if (creation.isSuccess || creation.isError) {
      creation.reset();
    }
  }

  async function handleCheckExisting() {
    const attempted = creation.variables;

    if (!attempted || !creation.isError || checking) {
      return;
    }

    setChecking(true);
    setCheckError(false);

    try {
      const items = await checkExistingProductions(attempted.projectId);

      const matching = items.some(
        (item) =>
          item.name === attempted.name &&
          item.contentType === attempted.contentType
      );

      setPossibleDuplicate(matching);
      setCheckMessage(
        matching
          ? 'Encontramos contenido con el mismo nombre y tipo. Revisá el listado antes de volver a crearlo.'
          : 'No encontramos contenido con el mismo nombre y tipo. Podés volver a intentarlo.'
      );

      onChecked(attempted.projectId);
      creation.reset();
    } catch {
      setCheckError(true);
    } finally {
      setChecking(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (disabled) {
      return;
    }

    creation.reset();
    setErrors({});
    setCheckMessage(undefined);
    setCheckError(false);
    setPossibleDuplicate(false);

    const result = createProductionSchema.safeParse({
      projectId: selectedProjectId,
      name,
      contentType
    });

    if (!result.success) {
      const nextErrors: ProductionFormErrors = {};

      for (const issue of result.error.issues) {
        const field = issue.path[0];

        if (field === 'projectId') {
          nextErrors.projectId = 'Seleccioná un proyecto activo.';
        }

        if (field === 'name') {
          nextErrors.name = name.trim()
            ? 'El nombre no puede superar los 120 caracteres.'
            : 'Ingresá un nombre para el contenido.';
        }

        if (field === 'contentType') {
          nextErrors.contentType = 'Seleccioná un tipo de contenido válido.';
        }
      }

      setErrors(nextErrors);
      return;
    }

    try {
      const production = await creation.mutateAsync(result.data);

      setName('');
      onCreated(production);
    } catch {
      // El estado de error se representa mediante la mutación.
    }
  }

  return (
    <section
      aria-labelledby="new-production-heading"
      className="workspace-panel min-w-0 space-y-3 rounded-xl border bg-card p-3.5 text-card-foreground"
    >
      <div className="space-y-1">
        <h2 id="new-production-heading" className="text-base font-semibold">
          Crear contenido
        </h2>

        <p className="text-xs text-muted-foreground">
          Creá un reel, una historia o un carrusel dentro de un proyecto.
        </p>
      </div>

      {!projectsAvailable ? (
        <p className="text-sm text-muted-foreground">
          Necesitamos comprobar los proyectos disponibles antes de crear
          contenido.
        </p>
      ) : activeProjects.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Necesitás un proyecto activo para crear contenido.
        </p>
      ) : null}

      <form onSubmit={handleSubmit} noValidate>
        <fieldset disabled={disabled} className="space-y-3">
          <div className="space-y-2">
            <label htmlFor="production-project" className="text-sm font-medium">
              Proyecto
            </label>

            <select
              id="production-project"
              name="projectId"
              required
              value={selectedProjectId}
              onChange={(event) => {
                setProjectId(event.target.value);
                clearFieldError('projectId');
              }}
              aria-invalid={Boolean(errors.projectId)}
              aria-describedby={
                errors.projectId ? 'production-project-error' : undefined
              }
              className={productionFieldClassName}
            >
              <option value="">Seleccioná un proyecto</option>

              {activeProjects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>

            {errors.projectId && (
              <p
                id="production-project-error"
                role="alert"
                className="text-xs text-destructive"
              >
                {errors.projectId}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <label htmlFor="production-name" className="text-sm font-medium">
              Nombre
            </label>

            <input
              ref={nameInputRef}
              id="production-name"
              name="name"
              type="text"
              required
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                clearFieldError('name');
              }}
              placeholder="Nombre del contenido"
              aria-invalid={Boolean(errors.name)}
              aria-describedby={
                errors.name ? 'production-name-error' : undefined
              }
              className={productionFieldClassName}
            />

            {errors.name && (
              <p
                id="production-name-error"
                role="alert"
                className="text-xs text-destructive"
              >
                {errors.name}
              </p>
            )}
          </div>

          <fieldset
            className="space-y-2"
            aria-describedby={
              errors.contentType ? 'production-type-error' : undefined
            }
          >
            <legend className="text-sm font-medium">Tipo de contenido</legend>

            <div className="grid grid-cols-3 gap-2">
              {contentTypeSchema.options.map((type) => {
                const { icon: Icon, label } = productionTypes[type];

                return (
                  <label key={type} className="relative min-w-0 cursor-pointer">
                    <input
                      type="radio"
                      name="contentType"
                      value={type}
                      checked={contentType === type}
                      onChange={() => {
                        setContentType(type);
                        clearFieldError('contentType');
                      }}
                      className="peer sr-only"
                    />

                    <span className="flex min-h-12 flex-col items-center justify-center gap-1.5 rounded-lg border bg-field-surface p-1.5 text-xs text-muted-foreground peer-checked:border-primary peer-checked:bg-selected-surface peer-checked:text-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-disabled:opacity-50">
                      <Icon className="size-5" aria-hidden="true" />

                      {label}
                    </span>
                  </label>
                );
              })}
            </div>

            {errors.contentType && (
              <p
                id="production-type-error"
                role="alert"
                className="text-xs text-destructive"
              >
                {errors.contentType}
              </p>
            )}
          </fieldset>

          <Button
            type="submit"
            size="lg"
            disabled={disabled}
            className="min-h-10 w-full"
          >
            <Plus aria-hidden="true" />

            {creation.isPending
              ? 'Creando contenido...'
              : possibleDuplicate
                ? 'Crear de todos modos'
                : 'Crear contenido'}
          </Button>
        </fieldset>
      </form>

      {creation.isSuccess && (
        <p role="status" className="text-sm text-success">
          Contenido creado correctamente.
        </p>
      )}

      {creation.isError && (
        <div className="space-y-2 rounded-lg border border-warning/30 bg-warning/10 p-2.5">
          <p role="alert" className="text-xs text-warning">
            No se pudo confirmar la creación del contenido. Comprobá el listado
            antes de volver a intentarlo.
          </p>

          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={checking}
            onClick={() => void handleCheckExisting()}
          >
            {checking ? 'Comprobando...' : 'Comprobar contenidos'}
          </Button>

          {checkError && (
            <p role="alert" className="text-xs text-destructive">
              No pudimos comprobar los contenidos. Intentá de nuevo.
            </p>
          )}
        </div>
      )}

      {checkMessage && (
        <p role="status" className="text-xs text-muted-foreground">
          {checkMessage}
        </p>
      )}
    </section>
  );
}
