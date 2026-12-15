import { NotificationToast } from '@/components/ui/notification-toast';

export interface EditorQueryFailure {
  id: 'production' | 'project' | 'draft' | 'resources';
  label: string;
  message: string;
  retrying: boolean;
  onRetry: () => void;
}

interface EditorQueryNotificationsProps {
  failures: readonly EditorQueryFailure[];
}

export function EditorQueryNotifications({
  failures
}: EditorQueryNotificationsProps) {
  const uniqueFailures = Array.from(
    new Map(failures.map((failure) => [failure.id, failure])).values()
  );

  if (uniqueFailures.length === 0) {
    return null;
  }

  if (uniqueFailures.length === 1) {
    const failure = uniqueFailures[0]!;

    return (
      <NotificationToast
        tone="error"
        title="Error de actualización"
        message={failure.message}
        action={{
          label:
            failure.id === 'resources' ? 'Reintentar recursos' : 'Reintentar',
          disabled: failure.retrying,
          onClick: failure.onRetry
        }}
      />
    );
  }

  const labels = uniqueFailures.map((failure) => failure.label).join(', ');

  const retrying = uniqueFailures.some((failure) => failure.retrying);

  function retryAll() {
    for (const failure of uniqueFailures) {
      if (!failure.retrying) {
        failure.onRetry();
      }
    }
  }

  return (
    <NotificationToast
      tone="error"
      title="Datos sin actualizar"
      message={`No se pudieron actualizar: ${labels}. Se conserva la sesión actual.`}
      action={{
        label: 'Reintentar todo',
        disabled: retrying,
        onClick: retryAll
      }}
    />
  );
}
