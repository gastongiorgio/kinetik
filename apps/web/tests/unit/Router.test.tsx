import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAppRouter } from '@/router';

function renderRouter(path: string) {
  const router = createAppRouter(
    createMemoryHistory({
      initialEntries: [path]
    })
  );

  render(<RouterProvider router={router} />);

  return router;
}

describe('Router', () => {
  beforeEach(() => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders the home route', async () => {
    renderRouter('/');

    expect(
      await screen.findByRole('heading', {
        name: 'Kinetik',
        level: 1
      })
    ).toBeInTheDocument();
  });

  it('renders the not found page for unknown routes', async () => {
    renderRouter('/unknown-route');

    expect(
      await screen.findByRole('heading', {
        name: 'Página no encontrada'
      })
    ).toBeInTheDocument();
  });

  it('allows returning to the home route', async () => {
    const user = userEvent.setup();
    const router = renderRouter('/unknown-route');

    await user.click(
      await screen.findByRole('link', {
        name: 'Volver al inicio'
      })
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Kinetik'
      })
    ).toBeInTheDocument();

    expect(router.state.location.pathname).toBe('/');
  });
});
