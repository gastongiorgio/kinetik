import type { MediaInsertionPoint } from '../create-media-insertion';

export const EDITOR_MEDIA_DRAG_TYPE = 'application/x-kinetik-media-asset';

export function getCanvasDropPoint(
  bounds: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>,
  canvas: { width: number; height: number },
  clientX: number,
  clientY: number
): MediaInsertionPoint | null {
  if (
    !Number.isFinite(clientX) ||
    !Number.isFinite(clientY) ||
    bounds.width <= 0 ||
    bounds.height <= 0
  ) {
    return null;
  }

  const relativeX = (clientX - bounds.left) / bounds.width;
  const relativeY = (clientY - bounds.top) / bounds.height;

  if (
    !Number.isFinite(relativeX) ||
    !Number.isFinite(relativeY) ||
    relativeX < 0 ||
    relativeX > 1 ||
    relativeY < 0 ||
    relativeY > 1
  ) {
    return null;
  }

  return {
    x: relativeX * canvas.width,
    y: relativeY * canvas.height
  };
}
