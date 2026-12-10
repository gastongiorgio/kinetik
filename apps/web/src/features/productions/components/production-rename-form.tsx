import { useEffect, useRef, useState, type FormEvent } from 'react';
import { updateProductionSchema, type Production } from '@kinetik/contracts';
import { Check, Pencil, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { useRenameProduction } from '../hooks/use-productions';

interface ProductionRenameFormProps {
  production: Production;
  canRename: boolean;
  asHeading?: boolean;
}

export function ProductionRenameForm({
  production,
  canRename,
  asHeading = false
}: ProductionRenameFormProps) {
  const Name = asHeading ? 'h2' : 'p';

  const rename = useRenameProduction();

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(production.name);
  const [error, setError] = useState<string>();

  const inputRef = useRef<HTMLInputElement>(null);
  const editButtonRef = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
      return;
    }

    if (restoreFocus.current) {
      restoreFocus.current = false;
      editButtonRef.current?.focus();
    }
  }, [editing]);

  function startEditing() {
    if (!canRename || rename.isPending) {
      return;
    }

    rename.reset();
    setName(production.name);
    setError(undefined);
    setEditing(true);
  }

  function finishEditing() {
    restoreFocus.current = true;
    setEditing(false);
  }

  function cancelEditing() {
    if (rename.isPending) {
      return;
    }

    rename.reset();
    setName(production.name);
    setError(undefined);
    finishEditing();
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
          : 'Ingresá un nombre para el contenido.'
      );

      inputRef.current?.focus();
      return;
    }

    try {
      const updated = await rename.mutateAsync({
        id: production.id,
        input: result.data
      });

      setName(updated.name);
      finishEditing();
    } catch {
      // Se conserva el nombre ingresado para permitir la recuperación.
    }
  }

  return (
    <div className="min-w-0 space-y-1">
      {editing ? (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="w-80 max-w-full space-y-1"
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault();
              event.stopPropagation();
              cancelEditing();
            }
          }}
        >
          <div className="flex min-w-0 items-center gap-1">
            <label htmlFor="production-rename" className="sr-only">
              Nuevo nombre
            </label>

            <input
              ref={inputRef}
              id="production-rename"
              type="text"
              name="name"
              required
              value={name}
              disabled={!canRename || rename.isPending}
              onChange={(event) => {
                setName(event.target.value);
                setError(undefined);

                if (rename.isError || rename.isSuccess) {
                  rename.reset();
                }
              }}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'production-rename-error' : undefined}
              className="h-8 min-w-0 flex-1 rounded-control border border-input bg-field-surface px-2 text-sm font-semibold text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-destructive disabled:opacity-50"
            />

            <Button
              type="submit"
              variant="ghost"
              size="icon-sm"
              disabled={!canRename || rename.isPending}
              aria-label="Guardar nombre"
              title="Guardar nombre (Enter)"
              className="shrink-0 text-success hover:text-success"
            >
              <Check aria-hidden="true" className="size-4" />
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              disabled={rename.isPending}
              aria-label="Cancelar"
              title="Cancelar (Escape)"
              onClick={cancelEditing}
              className="shrink-0 text-muted-foreground"
            >
              <X aria-hidden="true" className="size-4" />
            </Button>
          </div>

          {error && (
            <p
              id="production-rename-error"
              role="alert"
              className="text-xs text-destructive"
            >
              {error}
            </p>
          )}

          {rename.isPending && (
            <p role="status" className="text-xs text-muted-foreground">
              Guardando nombre...
            </p>
          )}
        </form>
      ) : (
        <div className="flex min-w-0 items-center gap-1">
          <Name
            title={production.name}
            className="min-w-0 truncate text-sm font-semibold"
          >
            {production.name}
          </Name>

          <Button
            ref={editButtonRef}
            type="button"
            variant="ghost"
            size="icon-sm"
            disabled={!canRename || rename.isPending}
            aria-label="Cambiar nombre"
            title="Cambiar nombre"
            onClick={startEditing}
            className="shrink-0 text-muted-foreground hover:text-foreground"
          >
            <Pencil aria-hidden="true" className="size-3.5" />
          </Button>
        </div>
      )}

      {rename.isSuccess && (
        <p role="status" className="text-xs text-success">
          Nombre guardado correctamente.
        </p>
      )}

      {rename.isError && (
        <p role="alert" className="text-xs text-destructive">
          No se pudo confirmar el cambio de nombre. Consultá nuevamente el
          contenido antes de reintentar.
        </p>
      )}
    </div>
  );
}
