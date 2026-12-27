import { useEffect, useRef, useState, type PointerEvent } from 'react';
import {
  getRotatedTransformBounds,
  getSafeAreaBounds,
  type CompositionCanvas,
  type CompositionSafeArea,
  type CompositionTemporalElement,
  type EvaluatedCompositionSubtitle
} from '@kinetik/contracts';
import { CompositionSubtitlePreview } from './composition-subtitle-preview';
import { getCompositionElementPosition } from './composition-visual-layout';
import {
  ELEMENT_DRAG_THRESHOLD,
  getElementDragPosition
} from './editor-element-drag';
import {
  createElementResizeUpdate,
  type ResizeHandle
} from './editor-element-resize';
import {
  EditorSelectionOutline,
  EditorResizeHandles
} from './editor-selection-outline';
import { snapElementPosition, type SnapLines } from './editor-element-snapping';
import { defaultSubtitleStyle } from '../editor-track-management';

type Style = EvaluatedCompositionSubtitle['style'];
type Props = {
  subtitles: readonly EvaluatedCompositionSubtitle[];
  canvas: CompositionCanvas;
  safeArea: CompositionSafeArea;
  enabled: boolean;
  onCommit?: (id: string, style: Style) => string | null;
  onSelect: () => void;
  snap: boolean;
  elements: readonly CompositionTemporalElement[];
};
type Gesture = {
  item: EvaluatedCompositionSubtitle;
  handle?: ResizeHandle;
  pointer: number;
  x: number;
  y: number;
  width: number;
  height: number;
  moved: boolean;
};

export function EditableSubtitles({
  subtitles,
  canvas,
  safeArea,
  enabled,
  onCommit,
  onSelect,
  snap,
  elements
}: Props) {
  const [selected, select] = useState<string | null>(null);
  const [preview, show] = useState<Style | null>(null);
  const [lines, setLines] = useState<SnapLines | null>(null);
  const [error, setError] = useState<string | null>(null);
  const gesture = useRef<Gesture | null>(null);
  const layer = useRef<HTMLDivElement>(null);
  function cancel() {
    gesture.current = null;
    show(null);
    setLines(null);
  }
  useEffect(() => {
    if (!selected) return;
    function outside(e: globalThis.PointerEvent) {
      if (!layer.current?.contains(e.target as Node)) {
        cancel();
        select(null);
        setError(null);
      }
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (!gesture.current) select(null);
        cancel();
        setError(null);
      }
    }
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', escape, true);
    window.addEventListener('blur', cancel);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('keydown', escape, true);
      window.removeEventListener('blur', cancel);
    };
  }, [selected]);
  function begin(
    e: PointerEvent<HTMLButtonElement>,
    item: EvaluatedCompositionSubtitle,
    handle?: ResizeHandle
  ) {
    if (!enabled || e.button !== 0 || gesture.current) return;
    e.stopPropagation();
    const rect = layer.current?.getBoundingClientRect();
    select(item.trackId);
    onSelect();
    setError(null);
    if (!rect?.width || !rect.height) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    gesture.current = {
      item,
      handle,
      pointer: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      width: rect.width,
      height: rect.height,
      moved: false
    };
  }
  function move(e: PointerEvent, finish = false) {
    const g = gesture.current;
    if (!g || g.pointer !== e.pointerId) return;
    const dx = e.clientX - g.x,
      dy = e.clientY - g.y;
    const original = g.item.style;
    const current = subtitles.find((s) => s.trackId === g.item.trackId);
    if (
      !enabled ||
      !current ||
      JSON.stringify(original) !== JSON.stringify(current.style)
    ) {
      cancel();
      return;
    }
    if (!g.moved && Math.hypot(dx, dy) < ELEMENT_DRAG_THRESHOLD) {
      if (finish) cancel();
      return;
    }
    g.moved = true;
    const delta = {
      x: (dx * canvas.width) / g.width,
      y: (dy * canvas.height) / g.height
    };
    const t = original.transform;
    let next: Style;
    if (g.handle) {
      const update = createElementResizeUpdate(
        {
          type: 'TEXT',
          id: g.item.block.id,
          name: 'Subtítulos',
          visible: true,
          opacity: original.opacity,
          transform: t,
          properties: {
            ...original.textStyle,
            text: g.item.block.text,
            widthMode: 'FIXED'
          }
        },
        canvas,
        g.handle,
        delta
      );
      if (update?.type !== 'TEXT' || !update.transform) {
        if (finish) cancel();
        return;
      }
      const p = update.properties;
      const transform = { ...t, ...update.transform };
      // La misma caja se comparte con frases que pueden ocupar más líneas.
      if (g.handle === 'e' || g.handle === 'w')
        transform.height = Math.max(t.height, transform.height);
      next = {
        ...original,
        transform,
        textStyle: {
          ...original.textStyle,
          fontSize: p?.fontSize ?? original.textStyle.fontSize,
          letterSpacing: p?.letterSpacing ?? original.textStyle.letterSpacing
        }
      };
    } else {
      const position = getElementDragPosition(t, canvas, delta);
      const result =
        snap && !e.shiftKey
          ? snapElementPosition({
              transform: t,
              position,
              canvas,
              margins: safeArea.margins,
              displayedWidth: g.width,
              displayedHeight: g.height,
              referenceElements: elements
            })
          : null;
      setLines(result?.lines ?? null);
      next = {
        ...original,
        transform: { ...t, ...(result?.position ?? position) }
      };
    }
    if (finish) {
      cancel();
      if ((dx || dy) && JSON.stringify(next) !== JSON.stringify(original))
        setError(onCommit?.(g.item.trackId, next) ?? null);
    } else show(next);
  }
  const active = enabled
    ? subtitles.find((s) => s.trackId === selected)
    : undefined;
  const style = active ? (preview ?? active.style) : null;
  const safe = getSafeAreaBounds(safeArea.margins, canvas);
  const box = style && getRotatedTransformBounds(style.transform);
  const outside =
    safeArea.enabled &&
    box &&
    (box.left < safe.left - 0.001 ||
      box.right > safe.right + 0.001 ||
      box.top < safe.top - 0.001 ||
      box.bottom > safe.bottom + 0.001);
  const position = (s: Style) =>
    getCompositionElementPosition(s.transform, canvas.width, canvas.height);
  return (
    <>
      <CompositionSubtitlePreview
        subtitles={
          active && preview
            ? subtitles.map((item) => ({ ...item, style: preview }))
            : subtitles
        }
        canvas={canvas}
      />
      {enabled && subtitles.length > 0 && (
        <div
          ref={layer}
          className="pointer-events-none absolute inset-0"
          onPointerMove={(e) => move(e)}
          onPointerUp={(e) => move(e, true)}
          onLostPointerCapture={cancel}
          onPointerCancel={cancel}
        >
          {subtitles.map((item) => (
            <button
              key={item.block.id}
              type="button"
              aria-label="Mover subtítulos"
              aria-pressed={selected === item.trackId}
              className="pointer-events-auto absolute touch-none cursor-move focus-visible:outline-2 focus-visible:outline-primary"
              style={position(style ?? item.style)}
              onPointerDown={(e) => begin(e, item)}
              onClick={() => {
                select(item.trackId);
                onSelect();
              }}
              onKeyDown={(e) => {
                const step = e.shiftKey ? 10 : 1;
                const x =
                  e.key === 'ArrowLeft'
                    ? -step
                    : e.key === 'ArrowRight'
                      ? step
                      : 0;
                const y =
                  e.key === 'ArrowUp'
                    ? -step
                    : e.key === 'ArrowDown'
                      ? step
                      : 0;
                if (!(x || y) || gesture.current) return;
                e.preventDefault();
                e.stopPropagation();
                select(item.trackId);
                onSelect();
                const t = item.style.transform;
                setError(
                  onCommit?.(item.trackId, {
                    ...item.style,
                    transform: {
                      ...t,
                      ...getElementDragPosition(t, canvas, { x, y })
                    }
                  }) ?? null
                );
              }}
            />
          ))}
          {active && style && (
            <>
              <EditorSelectionOutline
                transform={style.transform}
                canvas={canvas}
                isText
              />
              <EditorResizeHandles
                transform={style.transform}
                canvas={canvas}
                isText
                labelPrefix="Redimensionar subtítulos"
                onStart={(event, handle) => begin(event, active, handle)}
                onMove={(event) => {
                  event.stopPropagation();
                  move(event);
                }}
                onFinish={(event) => {
                  event.stopPropagation();
                  move(event, true);
                }}
                onCancel={cancel}
              />
              {lines && lines.x !== null && (
                <div
                  className="absolute inset-y-0 border-l border-primary"
                  style={{ left: (lines.x / canvas.width) * 100 + '%' }}
                />
              )}
              {lines && lines.y !== null && (
                <div
                  className="absolute inset-x-0 border-t border-primary"
                  style={{ top: (lines.y / canvas.height) * 100 + '%' }}
                />
              )}
              {(outside || error) && (
                <div
                  role="status"
                  className="absolute inset-x-1 top-1 z-20 rounded bg-card p-1 text-center text-xs text-warning shadow"
                >
                  {error ?? 'Subtítulos fuera de la zona segura.'}
                  {outside && !preview && (
                    <button
                      type="button"
                      className="pointer-events-auto ml-1 underline"
                      onClick={() =>
                        setError(
                          onCommit?.(active.trackId, {
                            ...style,
                            transform: defaultSubtitleStyle(canvas, safeArea)
                              .transform
                          }) ?? null
                        )
                      }
                    >
                      Reubicar
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </>
  );
}
