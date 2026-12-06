import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Button } from '@/components/ui/button';

describe('Button', () => {
  it('renders an accessible button', () => {
    render(<Button>Generar producción</Button>);

    expect(
      screen.getByRole('button', {
        name: 'Generar producción'
      })
    ).toBeEnabled();
  });

  it('calls the handler when clicked', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();

    render(<Button onClick={onClick}>Generar producción</Button>);

    await user.click(
      screen.getByRole('button', {
        name: 'Generar producción'
      })
    );

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('supports the disabled state', () => {
    render(<Button disabled>Generar producción</Button>);

    expect(
      screen.getByRole('button', {
        name: 'Generar producción'
      })
    ).toBeDisabled();
  });

  it('supports visual variants and sizes', () => {
    render(
      <Button variant="outline" size="sm">
        Cancelar
      </Button>
    );

    const button = screen.getByRole('button', {
      name: 'Cancelar'
    });

    expect(button).toHaveAttribute('data-variant', 'outline');
    expect(button).toHaveAttribute('data-size', 'sm');
  });

  it('supports rendering a different element through asChild', () => {
    render(
      <Button asChild>
        <a href="/projects">Ver proyectos</a>
      </Button>
    );

    expect(
      screen.getByRole('link', {
        name: 'Ver proyectos'
      })
    ).toHaveAttribute('href', '/projects');
  });
});
