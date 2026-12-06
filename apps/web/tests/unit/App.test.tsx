import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from '../../src/App.tsx';

describe('App', () => {
  it('renders the application heading inside the main landmark', () => {
    render(<App />);

    const main = screen.getByRole('main');

    expect(
      within(main).getByRole('heading', {
        level: 1,
        name: 'Kinetik'
      })
    ).toBeInTheDocument();
  });

  it('renders the application description and development environment', () => {
    render(<App />);

    expect(
      screen.getByText('Plataforma de producción multimedia.')
    ).toBeInTheDocument();

    expect(screen.getByText('Entorno de desarrollo')).toBeInTheDocument();
  });
});
