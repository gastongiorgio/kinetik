import type {
  CompositionCanvas,
  CompositionTransform
} from '@kinetik/contracts';

export interface DragPoint {
  x: number;
  y: number;
}

export const ELEMENT_DRAG_THRESHOLD = 3;

export function getCanvasPointer(
  bounds: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>,
  canvas: Pick<CompositionCanvas, 'width' | 'height'>,
  clientX: number,
  clientY: number
): DragPoint | null {
  if (bounds.width <= 0 || bounds.height <= 0) {
    return null;
  }

  const x = ((clientX - bounds.left) / bounds.width) * canvas.width;

  const y = ((clientY - bounds.top) / bounds.height) * canvas.height;

  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    return null;
  }

  return { x, y };
}

const MIN_VISIBLE_INSET = 64;
const GEOMETRY_EPSILON = 0.000001;

function dot(first: DragPoint, second: DragPoint): number {
  return first.x * second.x + first.y * second.y;
}

function subtract(first: DragPoint, second: DragPoint): DragPoint {
  return {
    x: first.x - second.x,
    y: first.y - second.y
  };
}

interface Boundary {
  normal: DragPoint;
  limit: number;
}

function clipPolygon(polygon: DragPoint[], boundary: Boundary): DragPoint[] {
  const result: DragPoint[] = [];

  for (let index = 0; index < polygon.length; index += 1) {
    const start = polygon[index];
    const end = polygon[(index + 1) % polygon.length];

    const startDistance = dot(start, boundary.normal) - boundary.limit;

    const endDistance = dot(end, boundary.normal) - boundary.limit;

    const startInside = startDistance <= GEOMETRY_EPSILON;
    const endInside = endDistance <= GEOMETRY_EPSILON;

    if (startInside !== endInside) {
      const fraction = startDistance / (startDistance - endDistance);

      result.push({
        x: start.x + (end.x - start.x) * fraction,
        y: start.y + (end.y - start.y) * fraction
      });
    }

    if (endInside) {
      result.push(end);
    }
  }

  return result;
}

function closestPointOnSegment(
  point: DragPoint,
  start: DragPoint,
  end: DragPoint
): DragPoint {
  const segment = subtract(end, start);
  const lengthSquared = dot(segment, segment);

  if (lengthSquared <= GEOMETRY_EPSILON) {
    return start;
  }

  const fraction = Math.max(
    0,
    Math.min(1, dot(subtract(point, start), segment) / lengthSquared)
  );

  return {
    x: start.x + segment.x * fraction,
    y: start.y + segment.y * fraction
  };
}

function constrainPoint(
  point: DragPoint,
  boundaries: Boundary[],
  extent: number
): DragPoint {
  if (
    boundaries.every(
      (boundary) =>
        dot(point, boundary.normal) <= boundary.limit + GEOMETRY_EPSILON
    )
  ) {
    return point;
  }

  let polygon: DragPoint[] = [
    { x: -extent, y: -extent },
    { x: extent, y: -extent },
    { x: extent, y: extent },
    { x: -extent, y: extent }
  ];

  for (const boundary of boundaries) {
    polygon = clipPolygon(polygon, boundary);
  }

  let closest: DragPoint = { x: 0, y: 0 };
  let minimumDistance = Number.POSITIVE_INFINITY;

  for (let index = 0; index < polygon.length; index += 1) {
    const candidate = closestPointOnSegment(
      point,
      polygon[index],
      polygon[(index + 1) % polygon.length]
    );

    const difference = subtract(point, candidate);
    const distance = dot(difference, difference);

    if (distance < minimumDistance) {
      minimumDistance = distance;
      closest = candidate;
    }
  }

  return closest;
}

export function getElementDragPosition(
  transform: CompositionTransform,
  canvas: Pick<CompositionCanvas, 'width' | 'height'>,
  delta: DragPoint,
  ellipse = false
): DragPoint {
  const radians = ((transform.rotation % 360) * Math.PI) / 180;

  const horizontal = {
    x: Math.cos(radians),
    y: Math.sin(radians)
  };

  const vertical = {
    x: -horizontal.y,
    y: horizontal.x
  };

  // Mantener el mismo margen para los cuatro bordes.
  // Reducirlo solamente en lienzos excepcionalmente pequenos.

  const inset = Math.min(
    MIN_VISIBLE_INSET,
    canvas.width / 4,
    canvas.height / 4
  );

  const canvasHalfWidth = canvas.width / 2 - inset;
  const canvasHalfHeight = canvas.height / 2 - inset;

  // Para las elipses utilizamos un rectangulo inscrito,
  // evitando considerar visibles sus esquinas transparentes.

  const coreScale = ellipse ? Math.SQRT1_2 : 1;

  const elementHalfWidth = (transform.width / 2) * coreScale;

  const elementHalfHeight = (transform.height / 2) * coreScale;

  const axes: DragPoint[] = [
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    horizontal,
    vertical
  ];

  const boundaries: Boundary[] = axes.flatMap((axis) => {
    const limit =
      canvasHalfWidth * Math.abs(axis.x) +
      canvasHalfHeight * Math.abs(axis.y) +
      elementHalfWidth * Math.abs(dot(axis, horizontal)) +
      elementHalfHeight * Math.abs(dot(axis, vertical));

    return [
      {
        normal: axis,
        limit
      },
      {
        normal: {
          x: -axis.x,
          y: -axis.y
        },
        limit
      }
    ];
  });

  const desiredCenter = {
    x: transform.x + delta.x + transform.width / 2 - canvas.width / 2,
    y: transform.y + delta.y + transform.height / 2 - canvas.height / 2
  };

  const extent =
    canvasHalfWidth + canvasHalfHeight + elementHalfWidth + elementHalfHeight;

  const center = constrainPoint(desiredCenter, boundaries, extent);

  return {
    x: center.x + canvas.width / 2 - transform.width / 2,
    y: center.y + canvas.height / 2 - transform.height / 2
  };
}
