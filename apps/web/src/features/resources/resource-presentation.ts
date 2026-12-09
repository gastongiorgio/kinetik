import { isAxiosError } from 'axios';

import type { MediaAssetScope, MediaType, Project } from '@kinetik/contracts';

export const resourceFieldClassName =
  'w-full rounded-lg border border-input bg-field-surface px-3 py-2 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60';

export const mediaTypeLabels: Record<MediaType, string> = {
  IMAGE: 'Imagen',
  VIDEO: 'Video',
  AUDIO: 'Audio'
};

export function formatResourceSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 ** 2) {
    return `${(bytes / 1024).toFixed(1)} KiB`;
  }

  return `${(bytes / 1024 ** 2).toFixed(2)} MiB`;
}

export function formatResourceDuration(milliseconds: number): string {
  const seconds = milliseconds / 1000;

  if (seconds < 60) {
    return `${seconds.toFixed(2)} s`;
  }

  const minutes = Math.floor(seconds / 60);
  const remainder = Math.floor(seconds % 60);

  return `${minutes}:${String(remainder).padStart(2, '0')}`;
}

export function getResourceScopeLabel(
  scope: MediaAssetScope,
  projects: Project[]
): string {
  if (scope.type === 'GLOBAL') {
    return 'Global';
  }

  const project = projects.find((item) => item.id === scope.projectId);

  const name = project?.name ?? 'Proyecto no disponible';

  return scope.type === 'PRODUCTION'
    ? `Exclusivo de producción · ${name}`
    : `Proyecto: ${name}`;
}

export function getResourceErrorMessage(
  error: unknown,
  fallback: string
): string {
  if (!isAxiosError(error)) {
    return fallback;
  }

  switch (error.response?.status) {
    case 400:
      return 'Los datos enviados no son válidos.';
    case 404:
      return 'El recurso o su contexto ya no está disponible.';
    case 409:
      return 'El estado cambió. Revisá la información actualizada antes de continuar.';
    case 413:
      return 'El archivo supera el tamaño máximo permitido por Kinetik.';
    case 415:
      return 'El formato o códec del archivo no es compatible.';
    case 422:
      return 'El archivo está vacío, dañado o no pudo ser validado.';
    case 503:
      return 'El servicio de procesamiento multimedia no está disponible.';
    default:
      return fallback;
  }
}
