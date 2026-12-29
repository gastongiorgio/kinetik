import {
  dashboardModuleSchema,
  type DashboardModuleId
} from '@kinetik/contracts';
import { useEffect, useState } from 'react';
import { z } from 'zod';

export const DASHBOARD_STORAGE_KEY = 'kinetik.dashboard.layout.v1';

export const dashboardLabels: Record<DashboardModuleId, string> = {
  summary: 'Resumen general',
  drafts: 'Seguir editando',
  jobs: 'Videos recientes',
  projects: 'Proyectos activos'
};

const preferencesSchema = z.strictObject({
  order: z.array(dashboardModuleSchema),
  hidden: z.array(dashboardModuleSchema)
});

const legacyModule = z.enum([
  'summary',
  'drafts',
  'jobs',
  'projects',
  'results'
]);
const legacySchema = z.strictObject({
  order: z.array(legacyModule),
  hidden: z.array(legacyModule)
});

type Preferences = z.infer<typeof preferencesSchema>;

function defaults(): Preferences {
  return { order: [...dashboardModuleSchema.options], hidden: [] };
}

function validLayout(order: string[], hidden: string[], length: number) {
  return (
    order.length === length &&
    new Set(order).size === length &&
    new Set(hidden).size === hidden.length
  );
}

function readPreferences(): Preferences {
  try {
    const stored = localStorage.getItem(DASHBOARD_STORAGE_KEY);
    if (!stored) return defaults();
    const value: unknown = JSON.parse(stored);
    const parsed = preferencesSchema.safeParse(value);
    if (
      parsed.success &&
      validLayout(
        parsed.data.order,
        parsed.data.hidden,
        dashboardModuleSchema.options.length
      )
    ) {
      return parsed.data;
    }
    // Ambos módulos anteriores se consolidan en la posición del primero.
    // Videos recientes queda visible si al menos uno estaba visible.
    const legacy = legacySchema.safeParse(value);
    if (
      !legacy.success ||
      !validLayout(
        legacy.data.order,
        legacy.data.hidden,
        legacyModule.options.length
      )
    )
      return defaults();
    const { order, hidden } = legacy.data;
    return {
      order: [
        ...new Set(
          order.map((module): DashboardModuleId =>
            module === 'results' ? 'jobs' : module
          )
        )
      ],
      hidden: [
        ...hidden.filter(
          (module): module is Exclude<DashboardModuleId, 'jobs'> =>
            module !== 'jobs' && module !== 'results'
        ),
        ...(hidden.includes('jobs') && hidden.includes('results')
          ? ['jobs' as const]
          : [])
      ]
    };
  } catch {
    return defaults();
  }
}

export function useDashboardPreferences() {
  const [preferences, setPreferences] = useState(readPreferences);

  useEffect(() => {
    try {
      localStorage.setItem(DASHBOARD_STORAGE_KEY, JSON.stringify(preferences));
    } catch {
      // La distribución sigue disponible durante la sesión.
    }
  }, [preferences]);

  function toggle(module: DashboardModuleId) {
    setPreferences((current) => ({
      ...current,
      hidden: current.hidden.includes(module)
        ? current.hidden.filter((id) => id !== module)
        : [...current.hidden, module]
    }));
  }

  function move(module: DashboardModuleId, direction: -1 | 1) {
    setPreferences((current) => {
      const order = [...current.order];
      const from = order.indexOf(module);
      const to = from + direction;
      if (from < 0 || to < 0 || to >= order.length) return current;
      [order[from], order[to]] = [order[to], order[from]];
      return { ...current, order };
    });
  }

  return {
    ...preferences,
    toggle,
    move,
    reset: () => setPreferences(defaults())
  };
}
