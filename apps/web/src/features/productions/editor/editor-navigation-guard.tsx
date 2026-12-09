import { useBlocker } from '@tanstack/react-router';
import { AlertDialog } from 'radix-ui';
import { TriangleAlert } from 'lucide-react';

import { Button } from '@/components/ui/button';

interface EditorNavigationGuardProps {
  dirty: boolean;
  saving: boolean;
}

export function EditorNavigationGuard({
  dirty,
  saving
}: EditorNavigationGuardProps) {
  const shouldProtect = dirty || saving;

  const blocker = useBlocker({
    shouldBlockFn: ({ current, next }) =>
      shouldProtect && current.pathname !== next.pathname,
    enableBeforeUnload: shouldProtect,
    withResolver: true
  });

  if (blocker.status !== 'blocked') {
    return null;
  }

  return (
    <AlertDialog.Root open>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" />

        <AlertDialog.Content
          className="fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 space-y-4 rounded-xl border bg-card p-5 text-card-foreground shadow-xl outline-none"
          onEscapeKeyDown={(event) => {
            event.preventDefault();
            blocker.reset();
          }}
        >
          <div className="flex items-center gap-2">
            <TriangleAlert
              aria-hidden="true"
              className="size-5 shrink-0 text-warning"
            />

            <AlertDialog.Title className="font-semibold">
              {saving ? 'Guardado en curso' : '¿Salir del editor?'}
            </AlertDialog.Title>
          </div>

          <AlertDialog.Description className="text-sm text-muted-foreground">
            {saving
              ? 'Esperá a que termine el guardado antes de salir del editor.'
              : dirty
                ? 'Tenés cambios sin guardar. Si salís del editor, perderás las modificaciones realizadas desde el último guardado.'
                : 'El borrador está guardado. Podés salir del editor.'}
          </AlertDialog.Description>

          <div className="flex flex-wrap justify-end gap-2">
            <AlertDialog.Cancel asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={blocker.reset}
              >
                Seguir editando
              </Button>
            </AlertDialog.Cancel>

            {!saving && (
              <Button
                type="button"
                variant={dirty ? 'destructive' : 'default'}
                size="sm"
                onClick={blocker.proceed}
              >
                {dirty ? 'Salir sin guardar' : 'Salir'}
              </Button>
            )}
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
