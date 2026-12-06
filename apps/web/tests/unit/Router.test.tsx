import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAppRouter } from '@/router';
import { THEME_STORAGE_KEY } from '@/theme/theme';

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
    localStorage.clear();
    document.documentElement.classList.remove('dark');

    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    document.documentElement.classList.remove('dark');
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
        name: 'Kinetik',
        level: 1
      })
    ).toBeInTheDocument();

    expect(router.state.location.pathname).toBe('/');
  });

  it.each([
    ['Proyectos', '/projects'],
    ['Biblioteca de recursos', '/resources'],
    ['Producciones', '/productions'],
    ['Plantillas', '/templates'],
    ['Herramientas', '/tools'],
    ['Configuración', '/settings']
  ])('navigates to %s from the sidebar', async (label, path) => {
    const user = userEvent.setup();
    const router = renderRouter('/');

    expect(
      await screen.findByRole('link', {
        name: 'Inicio'
      })
    ).toHaveAttribute('aria-current', 'page');

    await user.click(
      screen.getByRole('link', {
        name: label
      })
    );

    expect(
      await screen.findByRole('heading', {
        name: label,
        level: 1
      })
    ).toBeInTheDocument();

    expect(router.state.location.pathname).toBe(path);

    expect(
      screen.getByRole('link', {
        name: label
      })
    ).toHaveAttribute('aria-current', 'page');

    expect(
      screen.getByRole('link', {
        name: 'Inicio'
      })
    ).not.toHaveAttribute('aria-current', 'page');
  });

  it('supports direct access to a module route', async () => {
    renderRouter('/productions');

    expect(
      await screen.findByRole('heading', {
        name: 'Producciones',
        level: 1
      })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('link', {
        name: 'Producciones'
      })
    ).toHaveAttribute('aria-current', 'page');
  });

  it('preserves the selected theme across routes', async () => {
    const user = userEvent.setup();

    renderRouter('/');

    await user.click(
      await screen.findByRole('button', {
        name: 'Activar tema claro'
      })
    );

    await user.click(
      screen.getByRole('link', {
        name: 'Proyectos'
      })
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Proyectos',
        level: 1
      })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Activar tema oscuro'
      })
    ).toBeInTheDocument();

    expect(document.documentElement).not.toHaveClass('dark');

    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
  });
});
