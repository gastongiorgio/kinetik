import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConnectionStatus } from '@/components/layout/connection-status';
import { apiClient } from '@/lib/api/client';

describe('ConnectionStatus', () => {
  let queryClient: QueryClient;

  function renderConnectionStatus() {
    return render(
      <QueryClientProvider client={queryClient}>
        <ConnectionStatus />
      </QueryClientProvider>
    );
  }

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: {
          retry: false,
          gcTime: 0
        }
      }
    });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
    vi.restoreAllMocks();
  });

  it('shows the checking state while the request is pending', () => {
    vi.spyOn(apiClient, 'get').mockImplementation(
      () => new Promise<never>(() => {})
    );

    renderConnectionStatus();

    expect(screen.getByRole('status')).toHaveTextContent(
      'Comprobando conexión'
    );
  });

  it('shows a connected state for a valid health response', async () => {
    const request = vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: {
        status: 'ok',
        database: 'up'
      }
    });

    renderConnectionStatus();

    expect(await screen.findByText('Conectado')).toBeInTheDocument();

    expect(request).toHaveBeenCalledWith(
      '/health',
      expect.objectContaining({
        signal: expect.anything()
      })
    );
  });

  it('shows an unavailable state when the request fails', async () => {
    vi.spyOn(apiClient, 'get').mockRejectedValue(
      new Error('Connection failed')
    );

    renderConnectionStatus();

    expect(
      await screen.findByText('Servicio no disponible')
    ).toBeInTheDocument();
  });

  it('rejects invalid health responses', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: {
        status: 'ok',
        database: 'down'
      }
    });

    renderConnectionStatus();

    expect(
      await screen.findByText('Servicio no disponible')
    ).toBeInTheDocument();

    expect(screen.queryByText('Conectado')).not.toBeInTheDocument();
  });

  it('updates the status when the service fails and recovers', async () => {
    const request = vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: {
        status: 'ok',
        database: 'up'
      }
    });

    renderConnectionStatus();

    expect(await screen.findByText('Conectado')).toBeInTheDocument();

    request.mockRejectedValue(new Error('Connection lost'));

    await act(async () => {
      await queryClient.invalidateQueries({
        queryKey: ['health']
      });
    });

    expect(
      await screen.findByText('Servicio no disponible')
    ).toBeInTheDocument();

    request.mockResolvedValue({
      data: {
        status: 'ok',
        database: 'up'
      }
    });

    await act(async () => {
      await queryClient.invalidateQueries({
        queryKey: ['health']
      });
    });

    expect(await screen.findByText('Conectado')).toBeInTheDocument();
  });
});
