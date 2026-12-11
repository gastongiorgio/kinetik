import { useState, type FormEvent } from 'react';
import { createProjectSchema } from '@kinetik/contracts';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useCreateProject } from '../hooks/use-projects';

interface ProjectFormValues {
  name: string;
  description: string;
  niche: string;
}

type ProjectField = keyof ProjectFormValues;

type ProjectFormErrors = Partial<Record<ProjectField, string>>;

const initialValues: ProjectFormValues = {
  name: '',
  description: '',
  niche: ''
};

const fieldClassName =
  'w-full rounded-lg border border-input bg-field-surface px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-destructive';

interface ProjectFormProps {
  checkingProjects: boolean;
  onCheckProjects: () => void;
}

export function ProjectForm({
  checkingProjects,
  onCheckProjects
}: ProjectFormProps) {
  const creation = useCreateProject();

  const [values, setValues] = useState<ProjectFormValues>(initialValues);

  const [errors, setErrors] = useState<ProjectFormErrors>({});

  function updateField(field: ProjectField, value: string) {
    setValues((previous) => ({
      ...previous,
      [field]: value
    }));

    setErrors((previous) => ({
      ...previous,
      [field]: undefined
    }));

    if (creation.isSuccess || creation.isError) {
      creation.reset();
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (creation.isPending) {
      return;
    }

    creation.reset();
    setErrors({});

    const result = createProjectSchema.safeParse({
      name: values.name,
      description: values.description.trim() || null,
      niche: values.niche.trim() || null
    });

    if (!result.success) {
      const nextErrors: ProjectFormErrors = {};

      for (const issue of result.error.issues) {
        const field = issue.path[0];

        if (field === 'name') {
          nextErrors.name = values.name.trim()
            ? 'El nombre no puede superar los 120 caracteres.'
            : 'Ingresá un nombre para el proyecto.';
        }

        if (field === 'description') {
          nextErrors.description =
            'La descripción no puede superar los 2000 caracteres.';
        }

        if (field === 'niche') {
          nextErrors.niche = 'La temática no puede superar los 120 caracteres.';
        }
      }

      setErrors(nextErrors);
      return;
    }

    try {
      await creation.mutateAsync(result.data);

      setValues(initialValues);
    } catch {
      // El estado de error se representa mediante la mutación.
    }
  }

  return (
    <section
      aria-labelledby="new-project-heading"
      className="workspace-panel min-w-0 space-y-3 rounded-xl border bg-card p-3.5 text-card-foreground"
    >
      <div className="space-y-1">
        <h2 id="new-project-heading" className="text-base font-semibold">
          Nuevo proyecto
        </h2>

        <p className="text-xs text-muted-foreground">
          Organizá el contenido de tu marca o negocio.
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate>
        <fieldset disabled={creation.isPending} className="space-y-3">
          <div className="space-y-2">
            <label htmlFor="project-name" className="text-sm font-medium">
              Nombre <span aria-hidden="true">*</span>
            </label>

            <input
              id="project-name"
              name="name"
              type="text"
              required
              value={values.name}
              onChange={(event) => updateField('name', event.target.value)}
              placeholder="Ej.: FinanFIT"
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? 'project-name-error' : undefined}
              className={fieldClassName}
            />

            {errors.name && (
              <p
                id="project-name-error"
                role="alert"
                className="text-xs text-destructive"
              >
                {errors.name}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <label
              htmlFor="project-description"
              className="text-sm font-medium"
            >
              Descripción (opcional)
            </label>

            <textarea
              id="project-description"
              name="description"
              rows={4}
              value={values.description}
              onChange={(event) =>
                updateField('description', event.target.value)
              }
              placeholder="¿De qué trata tu proyecto?"
              aria-invalid={Boolean(errors.description)}
              aria-describedby={
                errors.description ? 'project-description-error' : undefined
              }
              className={`${fieldClassName} resize-y`}
            />

            {errors.description && (
              <p
                id="project-description-error"
                role="alert"
                className="text-xs text-destructive"
              >
                {errors.description}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <label htmlFor="project-niche" className="text-sm font-medium">
              Temática (opcional)
            </label>

            <input
              id="project-niche"
              name="niche"
              type="text"
              value={values.niche}
              onChange={(event) => updateField('niche', event.target.value)}
              placeholder="Ej.: Finanzas personales"
              aria-invalid={Boolean(errors.niche)}
              aria-describedby={
                errors.niche ? 'project-niche-error' : undefined
              }
              className={fieldClassName}
            />

            {errors.niche && (
              <p
                id="project-niche-error"
                role="alert"
                className="text-xs text-destructive"
              >
                {errors.niche}
              </p>
            )}
          </div>

          <Button
            type="submit"
            size="lg"
            disabled={creation.isPending}
            className="min-h-10 w-full"
          >
            <Plus aria-hidden="true" />

            {creation.isPending ? 'Creando proyecto...' : 'Crear proyecto'}
          </Button>
        </fieldset>
      </form>

      {creation.isSuccess && (
        <p role="status" className="text-sm text-success">
          Proyecto creado.
        </p>
      )}

      {creation.isError && (
        <div className="space-y-2">
          <p role="alert" className="text-sm text-destructive">
            No pudimos confirmar que el proyecto se creó. Comprobá si aparece en
            tus proyectos antes de volver a intentarlo.
          </p>

          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={checkingProjects}
            onClick={onCheckProjects}
          >
            {checkingProjects ? 'Comprobando...' : 'Comprobar proyectos'}
          </Button>
        </div>
      )}
    </section>
  );
}
