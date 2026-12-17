import {
  getRotatedTransformBounds,
  getSafeAreaBounds,
  type CanvasDimensions,
  type CompositionSafeAreaMargins,
  type CompositionTemporalElement,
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
  movingElementId?: string;
  referenceElements?: readonly Pick<
    CompositionTemporalElement,
    'id' | 'visible' | 'opacity' | 'transform'
  >[];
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

function getVisibleReferenceBounds(
  canvas: CanvasDimensions,
  movingElementId: string | undefined,
  referenceElements: NonNullable<ElementSnapOptions['referenceElements']>
) {
  return referenceElements.flatMap((reference) => {
    if (
      reference.id === movingElementId ||
      !reference.visible ||
      reference.opacity <= 0
    ) {
      return [];
    }

    const bounds = getRotatedTransformBounds(reference.transform);

    if (
      bounds.right <= 0 ||
      bounds.bottom <= 0 ||
      bounds.left >= canvas.width ||
      bounds.top >= canvas.height
    ) {
      return [];
    }

    return [bounds];
  });
}

export function snapElementPosition({
  transform,
  position,
  canvas,
  margins,
  displayedWidth,
  displayedHeight,
  ellipse = false,
  movingElementId,
  referenceElements = []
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

  for (const referenceBounds of getVisibleReferenceBounds(
    canvas,
    movingElementId,
    referenceElements
  )) {
    xTargets.push(
      referenceBounds.left,
      (referenceBounds.left + referenceBounds.right) / 2,
      referenceBounds.right
    );

    yTargets.push(
      referenceBounds.top,
      (referenceBounds.top + referenceBounds.bottom) / 2,
      referenceBounds.bottom
    );
  }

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

export interface ElementSpacing {
  axis: 'x' | 'y';
  start: number;
  end: number;
  cross: number;
  distance: number;
}

const MIN_SPACING_SCREEN_PX = 12;
const MAX_SPACING_SCREEN_PX = 120;

export function measureElementSpacing({
  transform,
  position,
  canvas,
  displayedWidth,
  displayedHeight,
  movingElementId,
  referenceElements = []
}: ElementSnapOptions): ElementSpacing[] {
  if (
    !Number.isFinite(displayedWidth) ||
    !Number.isFinite(displayedHeight) ||
    displayedWidth <= 0 ||
    displayedHeight <= 0
  ) {
    return [];
  }

  const moving = getRotatedTransformBounds({
    ...transform,
    ...position
  });

  const nearest = new Map<string, ElementSpacing>();

  function consider(
    axis: 'x' | 'y',
    side: 'before' | 'after',
    start: number,
    end: number,
    crossStart: number,
    crossEnd: number
  ) {
    const distance = end - start;

    const extent = axis === 'x' ? canvas.width : canvas.height;

    const displayedExtent = axis === 'x' ? displayedWidth : displayedHeight;

    const screenDistance = (distance / extent) * displayedExtent;

    if (
      distance < 1 ||
      crossEnd - crossStart <= EPSILON ||
      start < 0 ||
      end > extent ||
      screenDistance < MIN_SPACING_SCREEN_PX ||
      screenDistance > MAX_SPACING_SCREEN_PX
    ) {
      return;
    }

    const key = `${axis}:${side}`;

    const previous = nearest.get(key);

    if (previous && distance >= previous.distance - EPSILON) {
      return;
    }

    nearest.set(key, {
      axis,
      start,
      end,
      cross: (crossStart + crossEnd) / 2,
      distance
    });
  }

  for (const reference of getVisibleReferenceBounds(
    canvas,
    movingElementId,
    referenceElements
  )) {
    const verticalStart = Math.max(0, moving.top, reference.top);

    const verticalEnd = Math.min(
      canvas.height,
      moving.bottom,
      reference.bottom
    );

    const horizontalStart = Math.max(0, moving.left, reference.left);

    const horizontalEnd = Math.min(canvas.width, moving.right, reference.right);

    consider(
      'x',
      'before',
      reference.right,
      moving.left,
      verticalStart,
      verticalEnd
    );

    consider(
      'x',
      'after',
      moving.right,
      reference.left,
      verticalStart,
      verticalEnd
    );

    consider(
      'y',
      'before',
      reference.bottom,
      moving.top,
      horizontalStart,
      horizontalEnd
    );

    consider(
      'y',
      'after',
      moving.bottom,
      reference.top,
      horizontalStart,
      horizontalEnd
    );
  }

  const result: ElementSpacing[] = [];

  for (const axis of ['x', 'y'] as const) {
    const before = nearest.get(`${axis}:before`);
    const after = nearest.get(`${axis}:after`);

    if (before && after) {
      if (Math.round(before.distance) === Math.round(after.distance)) {
        result.push(before, after);
      } else {
        result.push(before.distance <= after.distance ? before : after);
      }
    } else if (before) {
      result.push(before);
    } else if (after) {
      result.push(after);
    }
  }

  return result;
}
