import type { ContentType } from '@kinetik/contracts';
import { Clapperboard, Layers, Smartphone } from 'lucide-react';

export const productionTypes = {
  REEL: {
    label: 'Reel',
    icon: Clapperboard
  },
  STORY: {
    label: 'Historia',
    icon: Smartphone
  },
  CAROUSEL: {
    label: 'Carrusel',
    icon: Layers
  }
} satisfies Record<
  ContentType,
  {
    label: string;
    icon: typeof Clapperboard;
  }
>;

export const productionFieldClassName =
  'min-h-10 w-full rounded-lg border border-input bg-field-surface px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-destructive disabled:opacity-50';

const dateFormatter = new Intl.DateTimeFormat('es-AR', {
  dateStyle: 'medium',
  timeStyle: 'short'
});

export function formatProductionDate(value: string): string {
  return dateFormatter.format(new Date(value));
}

export function formatGeneratedVideoName(
  contentType: ContentType,
  generationNumber: number
): string {
  const label =
    contentType === 'CAROUSEL' ? 'Video' : productionTypes[contentType].label;
  return `${label} ${generationNumber}`;
}
