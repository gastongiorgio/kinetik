import { useQuery } from '@tanstack/react-query';
import { cn } from '@/lib/utils';
import { getHealth } from '@/lib/api/health';

export function ConnectionStatus() {
  const health = useQuery({
    queryKey: ['health'],
    queryFn: ({ signal }) => getHealth(signal),
    retry: false,
    staleTime: 0,
    refetchInterval: 10000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    networkMode: 'always'
  });

  const label = health.isError
    ? 'Servicio no disponible'
    : health.isSuccess
      ? 'Conectado'
      : 'Comprobando conexión';

  const statusColor = health.isError
    ? 'text-destructive'
    : health.isSuccess
      ? 'text-success'
      : 'text-warning';

  const dotColor = health.isError
    ? 'bg-destructive'
    : health.isSuccess
      ? 'bg-success'
      : 'bg-warning';

  return (
    <div
      role="status"
      className={cn('flex items-center gap-2 text-xs font-medium', statusColor)}
    >
      <span
        aria-hidden="true"
        className={cn(
          'size-2 shrink-0 rounded-full',
          dotColor,
          health.isPending && 'animate-pulse'
        )}
      />

      <span>{label}</span>
    </div>
  );
}
