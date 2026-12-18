import { useState } from 'react';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import type {
  CanvasDimensions,
  CompositionSafeArea,
  ContentType
} from '@kinetik/contracts';

import { EditorSafeAreaPanel } from '@/features/productions/editor/editor-safe-area-panel';

const verticalCanvas: CanvasDimensions = {
  width: 1080,
  height: 1920
};

const initialSafeArea: CompositionSafeArea = {
  enabled: false,
  defaultPolicy: 'WARN',
  margins: {
    top: 0.1,
    bottom: 0.1,
    left: 0.1,
    right: 0.1
  }
};

interface StatefulPanelProps {
  contentType?: ContentType;
  canvas?: CanvasDimensions;
  canEdit?: boolean;
  onChange?: (safeArea: CompositionSafeArea) => void;
}

function StatefulPanel({
  contentType = 'REEL',
  canvas = verticalCanvas,
  canEdit = true,
  onChange
}: StatefulPanelProps) {
  const [safeArea, setSafeArea] = useState(initialSafeArea);

  return (
    <EditorSafeAreaPanel
      canvas={canvas}
      contentType={contentType}
      safeArea={safeArea}
      guidesVisible
      canEdit={canEdit}
      onChange={(next) => {
        setSafeArea(next);
        onChange?.(next);
      }}
    />
  );
}

describe('EditorSafeAreaPanel profiles', () => {
  it('applies the preferred organic reels profile', async () => {
    const user = userEvent.setup();

    const onChange = vi.fn<(safeArea: CompositionSafeArea) => void>();

    render(<StatefulPanel onChange={onChange} />);

    const selector = screen.getByRole('combobox', {
      name: 'Perfil de márgenes'
    });

    expect(selector).toHaveValue('CUSTOM');

    await user.selectOptions(selector, 'REELS_ORGANIC');

    expect(selector).toHaveValue('REELS_ORGANIC');

    expect(screen.getByTestId('safe-area-margin-top')).toHaveTextContent(
      '80 px'
    );

    expect(screen.getByTestId('safe-area-margin-bottom')).toHaveTextContent(
      '400 px'
    );

    expect(screen.getByTestId('safe-area-margin-left')).toHaveTextContent(
      '60 px'
    );

    expect(screen.getByTestId('safe-area-margin-right')).toHaveTextContent(
      '160 px'
    );

    expect(
      screen.getByRole('checkbox', {
        name: 'Activar zona segura'
      })
    ).not.toBeChecked();

    expect(onChange).toHaveBeenLastCalledWith({
      enabled: false,
      defaultPolicy: 'WARN',
      margins: {
        top: 80 / 1920,
        bottom: 400 / 1920,
        left: 60 / 1080,
        right: 160 / 1080
      }
    });
  });

  it('recognizes manually customized profile margins', async () => {
    const user = userEvent.setup();

    render(<StatefulPanel />);

    const selector = screen.getByRole('combobox', {
      name: 'Perfil de márgenes'
    });

    await user.selectOptions(selector, 'REELS_ORGANIC');

    await user.click(
      screen.getByRole('button', {
        name: 'Editar margen superior'
      })
    );

    const input = screen.getByRole('textbox', {
      name: 'Margen superior'
    });

    await user.clear(input);
    await user.type(input, '120{Enter}');

    expect(selector).toHaveValue('CUSTOM');

    expect(screen.getByTestId('safe-area-margin-top')).toHaveTextContent(
      '120 px'
    );

    expect(screen.getByTestId('safe-area-margin-bottom')).toHaveTextContent(
      '400 px'
    );
  });

  it('discards an unfinished margin edit when applying another profile', async () => {
    const user = userEvent.setup();

    render(<StatefulPanel />);

    const selector = screen.getByRole('combobox', {
      name: 'Perfil de márgenes'
    });

    await user.selectOptions(selector, 'REELS_ORGANIC');

    await user.click(
      screen.getByRole('button', {
        name: 'Editar margen superior'
      })
    );

    const input = screen.getByRole('textbox', {
      name: 'Margen superior'
    });

    await user.clear(input);
    await user.type(input, '999');

    await user.selectOptions(selector, 'INSTAGRAM_VERTICAL_CONSERVATIVE');

    expect(
      screen.queryByRole('textbox', {
        name: 'Margen superior'
      })
    ).not.toBeInTheDocument();

    expect(screen.getByTestId('safe-area-margin-top')).toHaveTextContent(
      '268,8 px'
    );
  });

  it('offers only compatible profiles for carousels', () => {
    render(
      <StatefulPanel
        contentType="CAROUSEL"
        canvas={{
          width: 1080,
          height: 1350
        }}
      />
    );

    expect(
      screen.queryByRole('option', {
        name: 'Reels orgánicos'
      })
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole('option', {
        name: 'Instagram Ads (conservador)'
      })
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole('option', {
        name: 'Margen de diseño (5 %)'
      })
    ).toBeInTheDocument();
  });

  it.each([
    [
      'STORY',
      { width: 1080, height: 1920 },
      'STORIES_ORGANIC',
      'Historias orgánicas',
      '250 px',
      '340 px',
      '60 px',
      '60 px'
    ],
    [
      'CAROUSEL',
      { width: 1080, height: 1350 },
      'CAROUSEL_ORGANIC',
      'Carruseles orgánicos',
      '80 px',
      '80 px',
      '80 px',
      '80 px'
    ]
  ] as const)(
    'applies organic safe area profiles for %s',
    async (contentType, canvas, profileId, label, top, bottom, left, right) => {
      const user = userEvent.setup();

      render(<StatefulPanel contentType={contentType} canvas={canvas} />);

      const selector = screen.getByRole('combobox', {
        name: 'Perfil de márgenes'
      });

      expect(screen.getByRole('option', { name: label })).toBeInTheDocument();

      await user.selectOptions(selector, profileId);

      expect(selector).toHaveValue(profileId);

      expect(screen.getByTestId('safe-area-margin-top')).toHaveTextContent(top);

      expect(screen.getByTestId('safe-area-margin-bottom')).toHaveTextContent(
        bottom
      );

      expect(screen.getByTestId('safe-area-margin-left')).toHaveTextContent(
        left
      );

      expect(screen.getByTestId('safe-area-margin-right')).toHaveTextContent(
        right
      );
    }
  );

  it('prevents profile changes in read-only mode', () => {
    render(<StatefulPanel canEdit={false} />);

    expect(
      screen.getByRole('combobox', {
        name: 'Perfil de márgenes'
      })
    ).toBeDisabled();
  });
});
