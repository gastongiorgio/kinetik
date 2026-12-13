import type {
  CompositionCanvas,
  CompositionTemporalElement,
  CompositionTransform
} from '@kinetik/contracts';

import type { ElementUpdate } from '../editor-element-update';

import { getElementDragPosition, type DragPoint } from './editor-element-drag';

const ROTATION_STEP = 15;
const ANGLE_EPSILON = 0.000001;

export function normalizeRotation(angle: number): number {
  return ((angle % 360) + 360) % 360;
}

export function getElementRotationTransform(
  initial: CompositionTransform,
  canvas: Pick<CompositionCanvas, 'width' | 'height'>,
  initialPointer: DragPoint,
  pointer: DragPoint,
  snap = false,
  ellipse = false
): CompositionTransform | null {
  const center = {
    x: initial.x + initial.width / 2,
    y: initial.y + initial.height / 2
  };

  const start = {
    x: initialPointer.x - center.x,
    y: initialPointer.y - center.y
  };

  const current = {
    x: pointer.x - center.x,
    y: pointer.y - center.y
  };

  if (
    !Object.values(start).every(Number.isFinite) ||
    !Object.values(current).every(Number.isFinite) ||
    Math.hypot(start.x, start.y) < ANGLE_EPSILON ||
    Math.hypot(current.x, current.y) < ANGLE_EPSILON
  ) {
    return null;
  }

  const startAngle = Math.atan2(start.y, start.x);

  const currentAngle = Math.atan2(current.y, current.x);

  const delta = ((currentAngle - startAngle) * 180) / Math.PI;

  if (!snap && Math.abs(normalizeRotation(delta + 180) - 180) < ANGLE_EPSILON) {
    return initial;
  }

  let rotation = initial.rotation + delta;

  if (snap) {
    rotation = Math.round(rotation / ROTATION_STEP) * ROTATION_STEP;
  }

  rotation = Math.round(normalizeRotation(rotation) * 100) / 100;

  rotation = normalizeRotation(rotation);

  const difference = Math.abs(
    normalizeRotation(rotation - initial.rotation + 180) - 180
  );

  if (difference < ANGLE_EPSILON) {
    return initial;
  }

  const requested = {
    ...initial,
    rotation
  };

  // Conservar el centro siempre que sea posible.
  // Corregir la posicion si la nueva orientacion
  // pudiera dejar el elemento fuera del lienzo.

  const position = getElementDragPosition(
    requested,
    canvas,
    { x: 0, y: 0 },
    ellipse
  );

  const transform = {
    ...requested,

    x:
      Math.abs(position.x - initial.x) < ANGLE_EPSILON ? initial.x : position.x,

    y: Math.abs(position.y - initial.y) < ANGLE_EPSILON ? initial.y : position.y
  };

  return Object.values(transform).every(Number.isFinite) ? transform : null;
}

export function createElementRotationUpdate(
  element: CompositionTemporalElement,
  canvas: Pick<CompositionCanvas, 'width' | 'height'>,
  initialPointer: DragPoint,
  pointer: DragPoint,
  snap = false
): ElementUpdate | null {
  const ellipse =
    element.type === 'SHAPE' && element.properties.shape === 'ELLIPSE';

  const transform = getElementRotationTransform(
    element.transform,
    canvas,
    initialPointer,
    pointer,
    snap,
    ellipse
  );

  if (!transform) {
    return null;
  }

  return {
    type: element.type,
    transform
  };
}
