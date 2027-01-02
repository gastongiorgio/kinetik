import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  cleanup,
  render,
  screen,
  waitFor,
  within
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProductionRenderEntry, RenderJob } from '@kinetik/contracts';
import { EditorRenderActions } from '@/features/productions/editor/editor-render-actions';
import { apiClient } from '@/lib/api/client';

const id = (n: number) =>
  '550e8400-e29b-41d4-a716-' + String(n).padStart(12, '0');
const productionId = id(1),
  jobId = id(2),
  versionId = id(3);
const now = '2026-12-29T12:00:00.000Z';
const completed: RenderJob = {
  id: jobId,
  productionId,
  versionId,
  status: 'COMPLETED',
  progress: 100,
  createdAt: now,
  startedAt: now,
  finishedAt: now,
  cancellationRequestedAt: null,
  errorCode: null
};
const entry: ProductionRenderEntry = {
  job: completed,
  versionNumber: 2,
  generationNumber: 2,
  deletionPending: false,
  draftRevision: 4,
  result: {
    jobId,
    versionId,
    format: 'MP4',
    compositionHash: 'a'.repeat(64),
    checksum: 'b'.repeat(64),
    sizeBytes: 100,
    frameCount: 60,
    durationMs: 2000,
    fps: 30,
    canvas: { width: 1080, height: 1920, backgroundColor: '#000000' }
  },
  review: null
};
const running: RenderJob = {
  ...completed,
  status: 'RUNNING',
  progress: 35,
  finishedAt: null
};
const historyKey = ['production-render-history', productionId];

describe('Editor render actions', () => {
  let client: QueryClient;
  beforeEach(() => {
    client = new QueryClient({
      defaultOptions: {
        queries: { retry: false, gcTime: 0 },
        mutations: { retry: false, gcTime: 0 }
      }
    });
  });
  afterEach(() => {
    cleanup();
    client.clear();
    vi.restoreAllMocks();
  });
  function show(canGenerate = true, revision: number | null = 4) {
    return render(
      <QueryClientProvider client={client}>
        <EditorRenderActions
          productionId={productionId}
          contentType="REEL"
          revision={revision}
          canGenerate={canGenerate}
        />
      </QueryClientProvider>
    );
  }
  async function openResults() {
    await userEvent.click(
      screen.getByRole('button', { name: 'Videos generados' })
    );
    return screen.getByRole('dialog', { name: 'Videos generados' });
  }

  it('keeps generation disabled until the draft is saved while allowing access to history', async () => {
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue({ data: [] });
    show(false, null);
    expect(
      screen.getByRole('button', { name: 'Generar video' })
    ).toBeDisabled();
    expect(get).not.toHaveBeenCalled();
    await openResults();
    expect(
      await screen.findByText('Todavía no hay videos generados.')
    ).toBeVisible();
  });

  it('starts from the current revision, tracks progress even when closed, and reopens the result', async () => {
    let entries: ProductionRenderEntry[] = [];
    vi.spyOn(apiClient, 'get').mockImplementation(async () => ({
      data: entries
    }));
    const post = vi.spyOn(apiClient, 'post').mockImplementation(async () => {
      entries = [{ ...entry, job: running, result: null }];
      return { data: running };
    });
    show();
    await userEvent.click(
      screen.getByRole('button', { name: 'Generar video' })
    );
    expect(await screen.findByRole('progressbar')).toHaveAttribute(
      'value',
      '35'
    );
    expect(post).toHaveBeenCalledExactlyOnceWith(
      '/productions/' + productionId + '/generate',
      { expectedRevision: 4 }
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Cerrar resultados' })
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Generando…' })).toBeDisabled();
    entries = [entry];
    await act(async () => {
      await client.invalidateQueries({ queryKey: historyKey });
    });
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Generar video' })
      ).toBeEnabled()
    );
    await openResults();
    expect(
      await screen.findByLabelText('Vista previa del video generado')
    ).toHaveAttribute('src', '/api/jobs/' + jobId + '/result');
  });

  it('cancels a running job and displays the confirmed outcome', async () => {
    let entries: ProductionRenderEntry[] = [
      { ...entry, job: running, result: null }
    ];
    vi.spyOn(apiClient, 'get').mockImplementation(async () => ({
      data: entries
    }));
    const cancelled: RenderJob = {
      ...running,
      errorCode: null,
      status: 'CANCELLED',
      finishedAt: now,
      cancellationRequestedAt: now
    };
    const post = vi.spyOn(apiClient, 'post').mockImplementation(async () => {
      entries = [{ ...entry, job: cancelled, result: null }];
      return { data: cancelled };
    });
    show();
    await openResults();
    await userEvent.click(
      await screen.findByRole('button', { name: 'Cancelar generación' })
    );
    expect(post).toHaveBeenCalledExactlyOnceWith('/jobs/' + jobId + '/cancel');
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: 'Cancelar generación' })
      ).not.toBeInTheDocument()
    );
    expect(
      await screen.findByText(
        'Podés generar una nueva versión desde el editor.'
      )
    ).toBeVisible();
  });

  it('reviews and downloads only the specifically selected historical video', async () => {
    const oldId = id(5);
    const old: ProductionRenderEntry = {
      ...entry,
      versionNumber: 2,
      generationNumber: 1,
      job: { ...completed, id: oldId },
      result: { ...entry.result!, jobId: oldId }
    };
    let entries = [entry, old];
    vi.spyOn(apiClient, 'get').mockImplementation(async () => ({
      data: entries
    }));
    const put = vi.spyOn(apiClient, 'put').mockImplementation(async () => {
      const approved: ProductionRenderEntry = {
        ...old,
        review: { status: 'APPROVED', notes: null, reviewedAt: now }
      };
      entries = [entry, approved];
      return { data: approved };
    });
    const head = vi
      .spyOn(apiClient, 'head')
      .mockResolvedValue({ headers: { 'content-type': 'video/mp4' } });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(function (this: HTMLAnchorElement) {
        expect(this.getAttribute('href')).toBe(
          '/api/jobs/' + oldId + '/export'
        );
      });
    show();
    const dialog = await openResults();
    await userEvent.click(
      await within(dialog).findByRole('button', { name: /Reel 1/ })
    );
    expect(
      screen.getByLabelText('Vista previa del video generado')
    ).toHaveAttribute('src', '/api/jobs/' + oldId + '/result');
    await userEvent.click(
      screen.getByRole('button', { name: 'Aprobar y descargar' })
    );
    await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
    expect(put).toHaveBeenCalledExactlyOnceWith(
      '/jobs/' + oldId + '/review',
      { status: 'APPROVED' },
      { timeout: 120_000 }
    );
    expect(head).toHaveBeenCalledExactlyOnceWith('/jobs/' + oldId + '/export', {
      timeout: 120_000
    });
    expect(
      await screen.findByRole('button', { name: 'Descargar video' })
    ).toBeVisible();
  });

  it('allows rejection without downloading and preserves the visible result', async () => {
    let entries = [entry];
    vi.spyOn(apiClient, 'get').mockImplementation(async () => ({
      data: entries
    }));
    const put = vi.spyOn(apiClient, 'put').mockImplementation(async () => {
      const rejected: ProductionRenderEntry = {
        ...entry,
        review: { status: 'REJECTED', notes: null, reviewedAt: now }
      };
      entries = [rejected];
      return { data: rejected };
    });
    const head = vi.spyOn(apiClient, 'head');
    show();
    await openResults();
    await userEvent.click(
      await screen.findByRole('button', { name: 'Rechazar' })
    );
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Eliminar video' })
      ).toBeEnabled()
    );
    expect(put).toHaveBeenCalledWith(
      '/jobs/' + jobId + '/review',
      { status: 'REJECTED' },
      { timeout: 120_000 }
    );
    expect(head).not.toHaveBeenCalled();
    expect(
      screen.getByLabelText('Vista previa del video generado')
    ).toBeVisible();
  });

  it('requires confirmation, deletes only the rejected video, and selects the remaining video', async () => {
    const rejected: ProductionRenderEntry = {
      ...entry,
      review: { status: 'REJECTED', notes: null, reviewedAt: now }
    };
    const oldId = id(9);
    const retained: ProductionRenderEntry = {
      ...entry,
      generationNumber: 1,
      job: { ...completed, id: oldId },
      result: { ...entry.result!, jobId: oldId }
    };
    let entries = [rejected, retained];
    vi.spyOn(apiClient, 'get').mockImplementation(async () => ({
      data: entries
    }));
    const remove = vi
      .spyOn(apiClient, 'delete')
      .mockImplementation(async () => {
        entries = [retained];
        return { status: 204 };
      });
    show();
    await openResults();
    await userEvent.click(
      await screen.findByRole('button', { name: 'Eliminar video' })
    );
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(remove).not.toHaveBeenCalled();
    await userEvent.click(
      screen.getByRole('button', { name: 'Eliminar video' })
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Eliminar definitivamente' })
    );
    await waitFor(() =>
      expect(remove).toHaveBeenCalledExactlyOnceWith(
        '/jobs/' + jobId + '/result',
        { timeout: 120_000 }
      )
    );
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: /Reel 2/ })
      ).not.toBeInTheDocument()
    );
    expect(screen.getByRole('button', { name: /Reel 1/ })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(
      screen.queryByRole('button', { name: 'Eliminar video' })
    ).not.toBeInTheDocument();
  });

  it('offers a retry for incomplete deletion without allowing approval or preview', async () => {
    let current: ProductionRenderEntry = {
      ...entry,
      review: { status: 'REJECTED', notes: null, reviewedAt: now }
    };
    vi.spyOn(apiClient, 'get').mockImplementation(async () => ({
      data: [current]
    }));
    const remove = vi
      .spyOn(apiClient, 'delete')
      .mockImplementation(async () => {
        current = { ...current, result: null, deletionPending: true };
        throw new Error('Simulated removal failure');
      });
    show();
    await openResults();
    await userEvent.click(
      await screen.findByRole('button', { name: 'Eliminar video' })
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Eliminar definitivamente' })
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudo confirmar la eliminación'
    );
    expect(
      await screen.findByRole('button', { name: 'Reintentar eliminación' })
    ).toBeEnabled();
    expect(
      screen.queryByRole('button', { name: 'Aprobar y descargar' })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText('Vista previa del video generado')
    ).not.toBeInTheDocument();
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it('never exports when the approval fails or the file becomes unavailable', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({ data: [entry] });
    vi.spyOn(apiClient, 'put').mockRejectedValue(new Error('approval failed'));
    const head = vi.spyOn(apiClient, 'head');
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    show();
    await openResults();
    await userEvent.click(
      await screen.findByRole('button', { name: 'Aprobar y descargar' })
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudo completar la descarga'
    );
    expect(head).not.toHaveBeenCalled();
    expect(click).not.toHaveBeenCalled();
  });

  it('preserves approval but never starts a download when verification fails', async () => {
    let entries = [entry];
    vi.spyOn(apiClient, 'get').mockImplementation(async () => ({
      data: entries
    }));
    vi.spyOn(apiClient, 'put').mockImplementation(async () => {
      const approved: ProductionRenderEntry = {
        ...entry,
        review: { status: 'APPROVED', notes: null, reviewedAt: now }
      };
      entries = [approved];
      return { data: approved };
    });
    vi.spyOn(apiClient, 'head').mockRejectedValue(
      new Error('file unavailable')
    );
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    show();
    await openResults();
    await userEvent.click(
      await screen.findByRole('button', { name: 'Aprobar y descargar' })
    );
    expect(await screen.findByRole('alert')).toBeVisible();
    expect(
      await screen.findByRole('button', { name: 'Descargar video' })
    ).toBeVisible();
    expect(click).not.toHaveBeenCalled();
  });

  it('recovers the real history after an uncertain start without retrying the generation', async () => {
    let entries: ProductionRenderEntry[] = [];
    vi.spyOn(apiClient, 'get').mockImplementation(async () => ({
      data: entries
    }));
    const post = vi.spyOn(apiClient, 'post').mockImplementation(async () => {
      entries = [{ ...entry, job: running, result: null }];
      throw new Error('connection lost after server accepted the job');
    });
    show();
    await userEvent.click(
      screen.getByRole('button', { name: 'Generar video' })
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudo confirmar el inicio'
    );
    expect(await screen.findByRole('progressbar')).toHaveAttribute(
      'value',
      '35'
    );
    expect(post).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole('button', { name: 'Cancelar generación' })
    ).toBeEnabled();
  });

  it('does not offer review or download for a missing completed file', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: [{ ...entry, result: null }]
    });
    show();
    await openResults();
    expect(
      await screen.findByText(
        'El archivo generado no está disponible. Podés volver a generarlo desde el editor.'
      )
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Aprobar y descargar' })
    ).not.toBeInTheDocument();
  });
});
