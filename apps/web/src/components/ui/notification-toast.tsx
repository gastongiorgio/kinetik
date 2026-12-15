import { createContext, useContext, useState, type ReactNode } from 'react';

import { createPortal } from 'react-dom';

import { CheckCircle2, CircleAlert, CircleX, Info, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type NotificationTone = 'success' | 'error' | 'warning' | 'info';

const notificationAppearance = {
  success: {
    label: 'Confirmación',
    icon: CheckCircle2,
    color: 'text-success',
    border: 'border-l-success'
  },
  error: {
    label: 'Error',
    icon: CircleX,
    color: 'text-destructive',
    border: 'border-l-destructive'
  },
  warning: {
    label: 'Advertencia',
    icon: CircleAlert,
    color: 'text-warning',
    border: 'border-l-warning'
  },
  info: {
    label: 'Información',
    icon: Info,
    color: 'text-info',
    border: 'border-l-info'
  }
} as const;

const NotificationViewportContext = createContext<HTMLDivElement | null>(null);

interface NotificationProviderProps {
  children: ReactNode;
}

export function NotificationProvider({ children }: NotificationProviderProps) {
  const [viewport, setViewport] = useState<HTMLDivElement | null>(null);

  return (
    <NotificationViewportContext.Provider value={viewport}>
      {children}

      {createPortal(
        <div
          ref={setViewport}
          role="region"
          aria-label="Notificaciones"
          data-testid="notification-viewport"
          className="pointer-events-none fixed right-4 bottom-4 z-50 flex max-h-[calc(100dvh-2rem)] w-[min(22rem,calc(100vw-2rem))] flex-col gap-2 overflow-y-auto overscroll-contain"
        />,
        document.body
      )}
    </NotificationViewportContext.Provider>
  );
}

interface NotificationToastProps {
  tone?: NotificationTone;
  title?: string;
  message: string;
  description?: string;

  action?: {
    label: string;
    disabled?: boolean;
    onClick: () => void;
  };

  onDismiss?: () => void;
}

export function NotificationToast({
  tone = 'error',
  title,
  message,
  description,
  action,
  onDismiss
}: NotificationToastProps) {
  const viewport = useContext(NotificationViewportContext);

  if (!viewport) {
    return null;
  }

  const appearance = notificationAppearance[tone];

  const Icon = appearance.icon;

  return createPortal(
    <div
      data-testid="notification-toast"
      data-tone={tone}
      className={cn(
        'pointer-events-auto flex shrink-0 items-start gap-3 rounded-lg border border-l-4 bg-card p-3 text-card-foreground shadow-lg',
        'motion-safe:animate-in motion-safe:slide-in-from-right-4 motion-safe:fade-in motion-safe:duration-200',
        appearance.border
      )}
    >
      <Icon
        aria-hidden="true"
        className={cn('mt-0.5 size-5 shrink-0', appearance.color)}
      />

      <div className="min-w-0 flex-1">
        <div role={tone === 'error' ? 'alert' : 'status'}>
          <p className="text-sm font-semibold">{title ?? appearance.label}</p>

          <p className="mt-1 text-xs leading-relaxed wrap-break-word text-muted-foreground">
            {message}
          </p>

          {description && (
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {description}
            </p>
          )}
        </div>

        {action && (
          <div className="mt-2 flex justify-end">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={action.disabled}
              onClick={action.onClick}
            >
              {action.label}
            </Button>
          </div>
        )}
      </div>

      {onDismiss && (
        <button
          type="button"
          aria-label="Cerrar notificación"
          title="Cerrar notificación"
          onClick={onDismiss}
          className="inline-flex size-6 shrink-0 items-center justify-center rounded-control text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        >
          <X aria-hidden="true" className="size-4" />
        </button>
      )}
    </div>,
    viewport
  );
}
