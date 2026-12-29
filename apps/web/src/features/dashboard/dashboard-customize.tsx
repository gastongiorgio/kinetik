import { ChevronDown, ChevronUp, SlidersHorizontal } from 'lucide-react';
import { Popover } from 'radix-ui';
import { Button } from '@/components/ui/button';
import {
  dashboardLabels,
  type useDashboardPreferences
} from './dashboard-preferences';

export function DashboardCustomize({
  preferences
}: {
  preferences: ReturnType<typeof useDashboardPreferences>;
}) {
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <Button type="button" variant="outline" size="sm">
          <SlidersHorizontal aria-hidden="true" />
          Personalizar
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          aria-label="Personalizar Inicio"
          align="end"
          sideOffset={6}
          className="workspace-panel z-50 w-[min(23rem,calc(100vw-2rem))] max-h-(--radix-popover-content-available-height) overflow-y-auto rounded-xl border bg-popover p-3 text-popover-foreground shadow-lg outline-none"
        >
          <h2 className="mb-3 text-sm font-semibold">Personalizar Inicio</h2>
          <ul className="space-y-1">
            {preferences.order.map((module, index) => (
              <li
                key={module}
                className="flex items-center gap-1 rounded-md border border-border/70 px-2 py-1"
              >
                <label className="flex min-w-0 flex-1 items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={!preferences.hidden.includes(module)}
                    onChange={() => preferences.toggle(module)}
                    className="size-4 shrink-0 accent-primary focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  {dashboardLabels[module]}
                </label>
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  aria-label={`Subir ${dashboardLabels[module]}`}
                  disabled={index === 0}
                  onClick={() => preferences.move(module, -1)}
                >
                  <ChevronUp aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  aria-label={`Bajar ${dashboardLabels[module]}`}
                  disabled={index === preferences.order.length - 1}
                  onClick={() => preferences.move(module, 1)}
                >
                  <ChevronDown aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex items-center justify-between gap-2 border-t pt-3">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={preferences.reset}
            >
              Restablecer
            </Button>
            <Popover.Close asChild>
              <Button type="button" size="sm">
                Listo
              </Button>
            </Popover.Close>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
