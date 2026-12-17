import {
  getRotatedTransformBounds,
  getSafeAreaBounds,
  type CanvasDimensions,
  type CompositionSafeAreaMargins,
  type CompositionTransform
} from '@kinetik/contracts';

import { getElementDragPosition, type DragPoint } from './editor-element-drag';

export const SNAP_DISTANCE_SCREEN_PX = 6;

const EPSILON = 0.000001;

export interface SnapLines {
  x: number | null;
  y: number | null;
}

export interface ElementSnapResult {
  position: DragPoint;
  lines: SnapLines;
}

interface ElementSnapOptions {
  transform: CompositionTransform;
  position: DragPoint;
  canvas: CanvasDimensions;
  margins: CompositionSafeAreaMargins;
  displayedWidth: number;
  displayedHeight: number;
  ellipse?: boolean;
}

interface AxisMatch {
  target: number;
  delta: number;
}

function findAxisMatch(
  anchors: number[],
  targets: number[],
  tolerance: number
): AxisMatch | null {
  let match: AxisMatch | null = null;

  for (const target of targets) {
    for (const anchor of anchors) {
      const delta = target - anchor;

      if (Math.abs(delta) > tolerance) {
        continue;
      }

      if (!match || Math.abs(delta) < Math.abs(match.delta) - EPSILON) {
        match = {
          target,
          delta
        };
      }
    }
  }

  return match;
}

export function snapElementPosition({
  transform,
  position,
  canvas,
  margins,
  displayedWidth,
  displayedHeight,
  ellipse = false
}: ElementSnapOptions): ElementSnapResult {
  const unsnapped: ElementSnapResult = {
    position,
    lines: {
      x: null,
      y: null
    }
  };

  if (
    !Number.isFinite(displayedWidth) ||
    !Number.isFinite(displayedHeight) ||
    displayedWidth <= 0 ||
    displayedHeight <= 0
  ) {
    return unsnapped;
  }

  const toleranceX = (SNAP_DISTANCE_SCREEN_PX / displayedWidth) * canvas.width;

  const toleranceY =
    (SNAP_DISTANCE_SCREEN_PX / displayedHeight) * canvas.height;

  const bounds = getRotatedTransformBounds({
    ...transform,
    ...position
  });

  const safeBounds = getSafeAreaBounds(margins, canvas);

  const xTargets = [
    0,
    canvas.width / 2,
    canvas.width,
    safeBounds.left,
    safeBounds.right
  ];

  const yTargets = [
    0,
    canvas.height / 2,
    canvas.height,
    safeBounds.top,
    safeBounds.bottom
  ];

  const matchX = findAxisMatch(
    [bounds.left, (bounds.left + bounds.right) / 2, bounds.right],
    xTargets,
    toleranceX
  );

  const matchY = findAxisMatch(
    [bounds.top, (bounds.top + bounds.bottom) / 2, bounds.bottom],
    yTargets,
    toleranceY
  );

  function trySnap(
    x: AxisMatch | null,
    y: AxisMatch | null
  ): ElementSnapResult | null {
    if (!x && !y) {
      return null;
    }

    const requested = {
      x: position.x + (x?.delta ?? 0),
      y: position.y + (y?.delta ?? 0)
    };

    const constrained = getElementDragPosition(
      transform,
      canvas,
      {
        x: requested.x - transform.x,
        y: requested.y - transform.y
      },
      ellipse
    );

    if (
      Math.abs(constrained.x - requested.x) > EPSILON ||
      Math.abs(constrained.y - requested.y) > EPSILON
    ) {
      return null;
    }

    return {
      position: requested,
      lines: {
        x: x?.target ?? null,
        y: y?.target ?? null
      }
    };
  }

  return (
    trySnap(matchX, matchY) ??
    trySnap(matchX, null) ??
    trySnap(null, matchY) ??
    unsnapped
  );
}
