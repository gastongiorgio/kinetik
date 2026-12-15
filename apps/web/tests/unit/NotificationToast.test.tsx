import { cleanup, render, screen, within } from '@testing-library/react';

import userEvent from '@testing-library/user-event';

import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  NotificationProvider,
  NotificationToast
} from '@/components/ui/notification-toast';

describe('NotificationToast', () => {
  afterEach(cleanup);

  it('renders notifications outside the application layout', () => {
    render(
      <NotificationProvider>
        <main data-testid="workspace">
          <NotificationToast message="No se pudo actualizar el borrador." />
        </main>
      </NotificationProvider>
    );

    const workspace = screen.getByTestId('workspace');

    const viewport = screen.getByRole('region', { name: 'Notificaciones' });

    const alert = within(viewport).getByRole('alert');

    expect(alert).toHaveTextContent('No se pudo actualizar el borrador.');

    expect(workspace).not.toContainElement(viewport);

    expect(workspace).not.toContainElement(alert);

    expect(viewport).toHaveClass('fixed');
  });

  it('stacks notifications in a single floating viewport', () => {
    render(
      <NotificationProvider>
        <NotificationToast tone="error" message="Error de conexión." />

        <NotificationToast tone="success" message="Borrador guardado." />

        <NotificationToast tone="warning" message="Proyecto archivado." />

        <NotificationToast tone="info" message="Recurso importado." />
      </NotificationProvider>
    );

    const viewport = screen.getByRole('region', { name: 'Notificaciones' });

    const notifications = within(viewport).getAllByTestId('notification-toast');

    expect(notifications).toHaveLength(4);

    expect(notifications[0]).toHaveAttribute('data-tone', 'error');

    expect(notifications[1]).toHaveAttribute('data-tone', 'success');

    expect(notifications[2]).toHaveAttribute('data-tone', 'warning');

    expect(notifications[3]).toHaveAttribute('data-tone', 'info');
  });

  it('supports retry actions and manual dismissal', async () => {
    const user = userEvent.setup();

    const retry = vi.fn();
    const dismiss = vi.fn();

    const { rerender } = render(
      <NotificationProvider>
        <NotificationToast
          message="No se pudo guardar."
          action={{
            label: 'Reintentar',
            onClick: retry
          }}
          onDismiss={dismiss}
        />
      </NotificationProvider>
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Reintentar'
      })
    );

    expect(retry).toHaveBeenCalledTimes(1);

    await user.click(
      screen.getByRole('button', {
        name: 'Cerrar notificación'
      })
    );

    expect(dismiss).toHaveBeenCalledTimes(1);

    rerender(
      <NotificationProvider>
        <NotificationToast
          message="No se pudo guardar."
          action={{
            label: 'Reintentar',
            disabled: true,
            onClick: retry
          }}
        />
      </NotificationProvider>
    );

    expect(
      screen.getByRole('button', {
        name: 'Reintentar'
      })
    ).toBeDisabled();

    rerender(
      <NotificationProvider>
        <main>Editor</main>
      </NotificationProvider>
    );

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
