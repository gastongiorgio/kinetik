import { AlertDialog } from 'radix-ui';
import { FileCheck, Pencil, TriangleAlert } from 'lucide-react';

import { Button } from '@/components/ui/button';

interface EditorRevisionConflictProps {
  refreshing: boolean;
  ready: boolean;
  dirty: boolean;
  canKeepLocal: boolean;
  onRefresh: () => void;
  onResolve: (strategy: 'server' | 'local') => void;
}

export function EditorRevisionConflict({
  refreshing,
  ready,
  dirty,
  canKeepLocal,
  onRefresh,
  onResolve
}: EditorRevisionConflictProps) {
  return (
    <section
      aria-label="Recuperación de versiones"
      className="shrink-0 space-y-2 rounded-lg border border-warning/30 bg-warning/10 p-3"
    >
      <div className="flex items-start gap-2">
        <TriangleAlert
          aria-hidden="true"
          className="mt-0.5 size-4 shrink-0 text-warning"
        />

        <div role="alert" className="space-y-1">
          <p className="text-sm font-medium text-warning">
            Hay otra versión guardada de esta producción
          </p>

          <p className="text-xs text-muted-foreground">
            Esta producción se modificó desde otra pestaña o sesión. Tu trabajo
            actual se conserva.
          </p>
        </div>
      </div>

      {ready && (
        <p role="status" className="text-xs text-success">
          Encontramos la última versión guardada.
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={refreshing}
          onClick={onRefresh}
        >
          {refreshing ? 'Buscando...' : 'Buscar última versión'}
        </Button>

        <AlertDialog.Root>
          <AlertDialog.Trigger asChild>
            <Button type="button" size="sm" disabled={!ready}>
              Elegir qué conservar
            </Button>
          </AlertDialog.Trigger>

          <AlertDialog.Portal>
            <AlertDialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" />

            <AlertDialog.Content className="fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 space-y-4 rounded-xl border bg-card p-5 text-card-foreground shadow-xl outline-none">
              <AlertDialog.Title className="font-semibold">
                ¿Qué versión querés conservar?
              </AlertDialog.Title>

              <AlertDialog.Description className="text-sm text-muted-foreground">
                Elegí con qué versión querés seguir trabajando.
              </AlertDialog.Description>

              <div className="space-y-3">
                {canKeepLocal && (
                  <div className="space-y-2 rounded-lg border p-3">
                    <div className="flex items-center gap-2">
                      <Pencil
                        aria-hidden="true"
                        className="size-4 text-primary"
                      />

                      <p className="text-sm font-medium">Mi trabajo actual</p>
                    </div>

                    <p className="text-xs text-muted-foreground">
                      Conservá lo que estás editando. Cuando vuelvas a guardar,
                      reemplazarás la última versión guardada.
                    </p>

                    <AlertDialog.Action asChild>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="w-full whitespace-normal"
                        disabled={!ready}
                        onClick={() => onResolve('local')}
                      >
                        Conservar mi trabajo
                      </Button>
                    </AlertDialog.Action>
                  </div>
                )}

                <div className="space-y-2 rounded-lg border p-3">
                  <div className="flex items-center gap-2">
                    <FileCheck
                      aria-hidden="true"
                      className="size-4 text-primary"
                    />

                    <p className="text-sm font-medium">
                      Última versión guardada
                    </p>
                  </div>

                  <p className="text-xs text-muted-foreground">
                    {dirty
                      ? 'Recuperá la última versión guardada. Perderás los cambios que todavía no guardaste.'
                      : 'Continuá trabajando desde la última versión guardada.'}
                  </p>

                  <AlertDialog.Action asChild>
                    <Button
                      type="button"
                      size="sm"
                      variant={dirty ? 'destructive' : 'outline'}
                      className="w-full whitespace-normal"
                      disabled={!ready}
                      onClick={() => onResolve('server')}
                    >
                      Recuperar versión guardada
                    </Button>
                  </AlertDialog.Action>
                </div>
              </div>

              <div className="flex justify-end">
                <AlertDialog.Cancel asChild>
                  <Button type="button" size="sm" variant="ghost">
                    Cancelar
                  </Button>
                </AlertDialog.Cancel>
              </div>
            </AlertDialog.Content>
          </AlertDialog.Portal>
        </AlertDialog.Root>
      </div>
    </section>
  );
}
