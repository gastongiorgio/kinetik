import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeToggle } from '@/components/theme/theme-toggle';
import { ThemeProvider } from '@/theme/theme-provider';
import { THEME_STORAGE_KEY } from '@/theme/theme';

function renderThemeToggle() {
  return render(
    <ThemeProvider>
      <ThemeToggle />
    </ThemeProvider>
  );
}

describe('Theme', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    document.documentElement.classList.remove('dark');
  });

  it('uses the dark theme by default', () => {
    renderThemeToggle();

    expect(document.documentElement).toHaveClass('dark');

    expect(
      screen.getByRole('button', {
        name: 'Activar tema claro'
      })
    ).toBeEnabled();
  });

  it('restores the saved light theme', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'light');

    renderThemeToggle();

    expect(document.documentElement).not.toHaveClass('dark');

    expect(
      screen.getByRole('button', {
        name: 'Activar tema oscuro'
      })
    ).toBeEnabled();
  });

  it('switches between themes and saves the preference', async () => {
    const user = userEvent.setup();

    renderThemeToggle();

    await user.click(
      screen.getByRole('button', {
        name: 'Activar tema claro'
      })
    );

    expect(document.documentElement).not.toHaveClass('dark');

    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');

    await user.click(
      screen.getByRole('button', {
        name: 'Activar tema oscuro'
      })
    );

    expect(document.documentElement).toHaveClass('dark');

    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
  });

  it('preserves the preference after remounting', async () => {
    const user = userEvent.setup();
    const { unmount } = renderThemeToggle();

    await user.click(
      screen.getByRole('button', {
        name: 'Activar tema claro'
      })
    );

    unmount();

    renderThemeToggle();

    expect(document.documentElement).not.toHaveClass('dark');
  });

  it('recovers from an invalid stored preference', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'invalid');

    renderThemeToggle();

    expect(document.documentElement).toHaveClass('dark');

    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
  });

  it('works when local storage is unavailable', async () => {
    const user = userEvent.setup();

    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('Storage unavailable');
    });

    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Storage unavailable');
    });

    renderThemeToggle();

    expect(document.documentElement).toHaveClass('dark');

    await user.click(
      screen.getByRole('button', {
        name: 'Activar tema claro'
      })
    );

    expect(document.documentElement).not.toHaveClass('dark');
  });
});
