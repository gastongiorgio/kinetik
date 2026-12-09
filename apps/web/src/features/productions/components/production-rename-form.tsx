import { useState, type FormEvent } from 'react';
import { updateProductionSchema, type Production } from '@kinetik/contracts';
import { Pencil } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { useRenameProduction } from '../hooks/use-productions';
import { productionFieldClassName } from '../production-presentation';

interface ProductionRenameFormProps {
  production: Production;
  canRename: boolean;
}

export function ProductionRenameForm({
  production,
  canRename
}: ProductionRenameFormProps) {
  const rename = useRenameProduction();

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(production.name);
  const [error, setError] = useState<string>();

  function startEditing() {
    rename.reset();
    setName(production.name);
    setError(undefined);
    setEditing(true);
  }

  function cancelEditing() {
    rename.reset();
    setName(production.name);
    setError(undefined);
    setEditing(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!canRename || rename.isPending) {
      return;
    }

    rename.reset();
    setError(undefined);

    const result = updateProductionSchema.safeParse({
      name
    });

    if (!result.success) {
      setError(
        name.trim()
          ? 'El nombre no puede superar los 120 caracteres.'
          : 'Ingresá un nombre para la producción.'
      );

      return;
    }

    try {
      const updated = await rename.mutateAsync({
        id: production.id,
        input: result.data
      });

      setName(updated.name);
      setEditing(false);
    } catch {
      // Se conserva el formulario para permitir la recuperación.
    }
  }

  return (
    <div
      className={editing ? 'min-w-0 basis-full space-y-3' : 'min-w-0 space-y-3'}
    >
      {editing ? (
        <form onSubmit={handleSubmit} noValidate className="space-y-3">
          <fieldset
            disabled={!canRename || rename.isPending}
            className="space-y-3"
          >
            <div className="space-y-2">
              <label
                htmlFor="production-rename"
                className="text-sm font-medium"
              >
                Nuevo nombre
              </label>

              <input
                id="production-rename"
                type="text"
                name="name"
                required
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  setError(undefined);

                  if (rename.isError || rename.isSuccess) {
                    rename.reset();
                  }
                }}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'production-rename-error' : undefined}
                className={productionFieldClassName}
              />

              {error && (
                <p
                  id="production-rename-error"
                  role="alert"
                  className="text-xs text-destructive"
                >
                  {error}
                </p>
              )}
            </div>

            <Button
              type="submit"
              disabled={!canRename || rename.isPending}
              size="sm"
              className="w-full"
            >
              {rename.isPending ? 'Guardando...' : 'Guardar nombre'}
            </Button>
          </fieldset>

          <Button
            type="button"
            variant="outline"
            disabled={rename.isPending}
            onClick={cancelEditing}
            size="sm"
            className="w-full"
          >
            Cancelar
          </Button>
        </form>
      ) : (
        <Button
          type="button"
          variant="outline"
          disabled={!canRename || rename.isPending}
          onClick={startEditing}
          size="sm"
          className="w-full"
        >
          <Pencil aria-hidden="true" />
          Cambiar nombre
        </Button>
      )}

      {rename.isSuccess && (
        <p role="status" className="text-sm text-success">
          Nombre guardado correctamente.
        </p>
      )}

      {rename.isError && (
        <p role="alert" className="text-sm text-destructive">
          No se pudo confirmar el cambio de nombre. Consultá nuevamente la
          producción antes de reintentar.
        </p>
      )}
    </div>
  );
}
