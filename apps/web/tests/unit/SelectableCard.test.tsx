import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { SelectableCard } from '@/components/ui/selectable-card';
import { Button } from '@/components/ui/button';

function SelectionExample({ onAction }: { onAction: () => void }) {
  const [selected, setSelected] = useState(false);

  return (
    <SelectableCard
      label="Seleccionar proyecto"
      selected={selected}
      onSelect={() => setSelected((current) => !current)}
      actions={
        <Button type="button" onClick={onAction}>
          Ver contenido
        </Button>
      }
    >
      <h3>Proyecto creativo</h3>
      <p>Contenido de prueba.</p>
    </SelectableCard>
  );
}

describe('SelectableCard', () => {
  it('renders its content and starts unselected', () => {
    render(<SelectionExample onAction={vi.fn()} />);

    expect(
      screen.getByRole('heading', {
        name: 'Proyecto creativo'
      })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Seleccionar proyecto'
      })
    ).toHaveAttribute('aria-pressed', 'false');
  });

  it('toggles selection when clicked repeatedly', async () => {
    const user = userEvent.setup();

    render(<SelectionExample onAction={vi.fn()} />);

    const card = screen.getByRole('button', {
      name: 'Seleccionar proyecto'
    });

    await user.click(card);

    expect(card).toHaveAttribute('aria-pressed', 'true');

    await user.click(card);

    expect(card).toHaveAttribute('aria-pressed', 'false');
  });

  it('supports selection using the keyboard', async () => {
    const user = userEvent.setup();

    render(<SelectionExample onAction={vi.fn()} />);

    const card = screen.getByRole('button', {
      name: 'Seleccionar proyecto'
    });

    await user.tab();

    expect(card).toHaveFocus();

    await user.keyboard('{Enter}');

    expect(card).toHaveAttribute('aria-pressed', 'true');

    await user.keyboard(' ');

    expect(card).toHaveAttribute('aria-pressed', 'false');
  });

  it('executes card actions without changing selection', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();

    render(<SelectionExample onAction={onAction} />);

    const card = screen.getByRole('button', {
      name: 'Seleccionar proyecto'
    });

    const action = screen.getByRole('button', {
      name: 'Ver contenido'
    });

    await user.click(action);

    expect(onAction).toHaveBeenCalledTimes(1);
    expect(card).toHaveAttribute('aria-pressed', 'false');

    await user.click(card);
    await user.click(action);

    expect(onAction).toHaveBeenCalledTimes(2);
    expect(card).toHaveAttribute('aria-pressed', 'true');
  });
});
