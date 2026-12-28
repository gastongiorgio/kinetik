import { render, fireEvent, screen } from '@testing-library/react';
import { it, expect, vi } from 'vitest';
import {
  getSafeAreaBounds,
  type EvaluatedCompositionSubtitle
} from '@kinetik/contracts';
import { createEditorComposition } from '@/features/productions/create-initial-composition';
import { defaultSubtitleStyle } from '@/features/productions/editor-track-management';
import { EditableSubtitles } from '@/features/productions/editor/editable-subtitles';
import { CompositionSubtitlePreview } from '@/features/productions/editor/composition-subtitle-preview';
const { canvas, safeArea } = createEditorComposition({
  mode: 'TEMPORAL',
  contentType: 'REEL'
});
const item: EvaluatedCompositionSubtitle = {
  trackId: crypto.randomUUID(),
  block: {
    id: crypto.randomUUID(),
    text: 'Prueba',
    words: [],
    startMs: 0,
    durationMs: 2000
  },
  style: defaultSubtitleStyle(canvas, safeArea),
  activeWordIndex: null,
  offsetMs: 0
};
function setup(enabled = true, snap = false) {
  const commit = vi.fn().mockReturnValue(null);
  render(
    <EditableSubtitles
      subtitles={[item]}
      canvas={canvas}
      safeArea={safeArea}
      enabled={enabled}
      onCommit={commit}
      onSelect={vi.fn()}
      elements={[]}
      snap={snap}
    />
  );
  return commit;
}
function drag(target: HTMLElement, dx: number, dy: number, abort = false) {
  const layer = screen.getByRole('button', {
    name: 'Mover subtítulos'
  }).parentElement!;
  vi.spyOn(layer, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, 540, 960)
  );
  for (const type of ['pointerdown', 'pointermove', 'pointerup']) {
    if (abort && type === 'pointerup')
      fireEvent.keyDown(document, { key: 'Escape' });
    const event = new MouseEvent(type, {
      bubbles: true,
      button: 0,
      clientX: type === 'pointerdown' ? 0 : dx,
      clientY: type === 'pointerdown' ? 0 : dy
    });
    Object.defineProperty(event, 'pointerId', { value: 1 });
    fireEvent(target, event);
  }
}
it('starts inside the organic reel profile and respects custom margins', () => {
  expect(safeArea.enabled).toBe(true);
  expect(getSafeAreaBounds(safeArea.margins, canvas)).toMatchObject({
    left: 60,
    right: 920,
    bottom: 1520
  });
  for (const area of [
    safeArea,
    {
      enabled: true,
      margins: { left: 0.15, right: 0.25, top: 0.1, bottom: 0.28 }
    }
  ]) {
    const t = defaultSubtitleStyle(canvas, area).transform;
    const b = getSafeAreaBounds(area.margins, canvas);
    expect(t.x).toBeGreaterThan(b.left);
    expect(t.x + t.width).toBeLessThan(b.right);
    expect(t.y).toBeGreaterThanOrEqual(canvas.height / 2);
    expect(t.y + t.height).toBeLessThan(b.bottom);
  }
});
it('moves freely in canvas units, warns, and restores safe geometry on request', () => {
  const commit = setup();
  const btn = screen.getByRole('button', { name: 'Mover subtítulos' });
  drag(btn, 40, 30);
  expect(commit).toHaveBeenCalledTimes(1);
  expect(commit).toHaveBeenCalledWith(item.trackId, {
    ...item.style,
    transform: {
      ...item.style.transform,
      x: item.style.transform.x + 80,
      y: item.style.transform.y + 60
    }
  });
});
it('offers to move a legacy box back inside the guides', () => {
  const commit = vi.fn().mockReturnValue(null);
  render(
    <EditableSubtitles
      subtitles={[{ ...item, style: defaultSubtitleStyle(canvas) }]}
      canvas={canvas}
      safeArea={safeArea}
      enabled
      onCommit={commit}
      onSelect={vi.fn()}
      elements={[]}
      snap={false}
    />
  );
  fireEvent.click(screen.getByRole('button', { name: 'Mover subtítulos' }));
  expect(screen.getByRole('status')).toHaveTextContent(
    'fuera de la zona segura'
  );
  expect(
    screen.getByTestId('element-selection-solid').firstElementChild
  ).toHaveClass('outline-selected-border');
  expect(
    screen.getByTestId('element-selection-solid').firstElementChild
  ).not.toHaveClass('outline-warning');
  fireEvent.click(screen.getByRole('button', { name: 'Reubicar' }));
  expect(commit).toHaveBeenCalledWith(item.trackId, item.style);
});
it('scales text at corners, changes width at edges and cancels a drag', () => {
  const commit = setup();
  const btn = screen.getByRole('button', { name: 'Mover subtítulos' });
  drag(btn, 50, 30, true);
  expect(commit).not.toHaveBeenCalled();
  fireEvent.click(btn);
  expect(
    screen.getAllByRole('button', { name: /Redimensionar subtítulos/ })
  ).toHaveLength(8);
  expect(
    screen.getByTestId('element-selection-solid').firstElementChild
  ).toHaveClass('outline', 'outline-solid', 'outline-selected-border');
  expect(
    screen.getByRole('button', { name: /esquina inferior derecha/i })
      .firstElementChild
  ).toHaveClass(
    'size-2.5',
    'rounded-full',
    'bg-white',
    'border-selected-border'
  );
  expect(
    screen.getByRole('button', { name: /borde derecho/i }).firstElementChild
  ).toHaveClass(
    'h-3.5',
    'w-1.5',
    'rounded-full',
    'bg-white',
    'border-selected-border'
  );
  expect(
    screen.getByRole('button', { name: /borde superior/i }).firstElementChild
  ).toHaveClass(
    'h-1.5',
    'w-3.5',
    'rounded-full',
    'bg-white',
    'border-selected-border'
  );
  drag(
    screen.getByRole('button', { name: /Esquina inferior derecha/i }),
    40,
    15
  );
  expect(commit.mock.calls[0][1].textStyle.fontSize).toBeGreaterThan(
    item.style.textStyle.fontSize
  );
  drag(screen.getByRole('button', { name: /Borde derecho/i }), -20, 0);
  expect(commit.mock.calls[1][1].transform.width).toBeCloseTo(
    item.style.transform.width - 40
  );
  expect(commit.mock.calls[1][1].textStyle).toEqual(item.style.textStyle);
});
it('snaps to the safe edge at the displayed zoom', () => {
  const commit = setup(true, true);
  drag(screen.getByRole('button', { name: 'Mover subtítulos' }), -10, 0);
  expect(commit.mock.calls[0][1].transform.x).toBeCloseTo(60);
});
it('leaves playback and read-only previews without handles', () => {
  setup(false);
  expect(screen.getByText('Prueba')).toBeVisible();
  expect(screen.queryByRole('button')).toBeNull();
});

it('renders dynamic captions from the evaluated active word, including pauses', () => {
  const caption: EvaluatedCompositionSubtitle = {
    ...item,
    block: {
      ...item.block,
      text: 'Uno dos.',
      words: [
        { text: 'Uno', startMs: 0, durationMs: 500 },
        { text: 'dos.', startMs: 750, durationMs: 700 }
      ]
    },
    style: {
      ...item.style,
      presentation: 'KARAOKE',
      highlightColor: '#FFCC00'
    },
    activeWordIndex: 0
  };
  const draw = (
    activeWordIndex: number | null,
    presentation: 'KARAOKE' | 'WORD_BY_WORD'
  ) => (
    <CompositionSubtitlePreview
      canvas={canvas}
      subtitles={[
        {
          ...caption,
          activeWordIndex,
          style: { ...caption.style, presentation }
        }
      ]}
    />
  );
  const view = render(draw(0, 'KARAOKE'));
  const block = view.container.querySelector(
    '[data-composition-subtitle-block-id]'
  )!;
  expect(block).toHaveTextContent('Uno dos.');
  expect(block.querySelector('[data-subtitle-highlight]')).toHaveTextContent(
    'Uno'
  );
  expect(block.querySelector('[data-subtitle-highlight]')).toHaveStyle({
    color: 'rgb(255, 204, 0)'
  });
  const layout = block.getAttribute('style');
  view.rerender(draw(1, 'KARAOKE'));
  expect(block.querySelector('[data-subtitle-highlight]')).toHaveTextContent(
    'dos.'
  );
  view.rerender(draw(null, 'KARAOKE'));
  expect(block).toHaveTextContent('Uno dos.');
  expect(block.querySelector('[data-subtitle-highlight]')).toBeNull();
  view.rerender(draw(1, 'WORD_BY_WORD'));
  expect(block).toHaveTextContent(/^dos\.$/);
  expect(block.querySelector('[data-subtitle-highlight]')).toBeNull();
  view.rerender(draw(null, 'WORD_BY_WORD'));
  expect(block).toHaveTextContent(/^$/);
  expect(block.getAttribute('style')).toBe(layout);
});

it('fits the outline and handles to the rendered phrase without changing its layout', () => {
  const commit = vi.fn().mockReturnValue(null);
  const props = {
    canvas,
    safeArea,
    enabled: true,
    onCommit: commit,
    onSelect: vi.fn(),
    elements: [],
    snap: false
  };
  const view = render(<EditableSubtitles {...props} subtitles={[item]} />);
  const button = screen.getByRole('button', { name: /Mover subt/ });
  const layer = button.parentElement!;
  const preview = screen
    .getByText(item.block.text)
    .closest<HTMLElement>('[data-composition-subtitle-block-id]')!;
  vi.spyOn(layer, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(10, 20, 540, 960)
  );
  vi.spyOn(preview, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(50, 500, 400, 150)
  );
  const createRange = document.createRange.bind(document);
  let visibleText = new DOMRect(100, 550, 150, 32);
  const range = vi.spyOn(document, 'createRange').mockImplementation(() =>
    Object.assign(createRange(), {
      getBoundingClientRect: () => visibleText
    })
  );
  try {
    const layout = preview.getAttribute('style');
    fireEvent.click(button);
    const frame = screen.getByTestId('element-selection-solid');
    const handles = screen.getByRole('group', {
      name: /Controles de redimensionamiento/
    }).firstElementChild;
    expect(parseFloat(frame.style.width)).toBeCloseTo((154 / 540) * 100);
    expect(parseFloat(frame.style.height)).toBeCloseTo((36 / 960) * 100);
    expect(parseFloat(frame.style.left)).toBeCloseTo((88 / 540) * 100);
    expect(handles).toHaveStyle({
      width: frame.style.width,
      height: frame.style.height
    });
    expect(button).toHaveStyle({
      width: frame.style.width,
      height: frame.style.height
    });
    expect(preview.getAttribute('style')).toBe(layout);

    visibleText = new DOMRect(140, 555, 70, 16);
    view.rerender(
      <EditableSubtitles
        {...props}
        subtitles={[{ ...item, block: { ...item.block, text: 'Otra frase' } }]}
      />
    );
    expect(parseFloat(frame.style.width)).toBeCloseTo((74 / 540) * 100);
    expect(parseFloat(frame.style.height)).toBeCloseTo((20 / 960) * 100);
    expect(preview.getAttribute('style')).toBe(layout);
    expect(commit).not.toHaveBeenCalled();
    drag(button, 10, -10);
    expect(commit).toHaveBeenCalledWith(item.trackId, {
      ...item.style,
      transform: {
        ...item.style.transform,
        x: item.style.transform.x + 20,
        y: item.style.transform.y - 20
      }
    });
  } finally {
    range.mockRestore();
  }
});
