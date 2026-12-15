import type {
  CompositionCanvas,
  CompositionTemporalElement,
  CompositionTextElement,
  CompositionTransform
} from '@kinetik/contracts';

import type { ElementUpdate } from '../editor-element-update';

import { measureTextHeight } from './editor-text-layout';

import { getElementDragPosition, type DragPoint } from './editor-element-drag';

export const RESIZE_HANDLES = [
  {
    id: 'nw',
    x: -1,
    y: -1,
    label: 'Esquina superior izquierda'
  },
  {
    id: 'n',
    x: 0,
    y: -1,
    label: 'Borde superior'
  },
  {
    id: 'ne',
    x: 1,
    y: -1,
    label: 'Esquina superior derecha'
  },
  {
    id: 'e',
    x: 1,
    y: 0,
    label: 'Borde derecho'
  },
  {
    id: 'se',
    x: 1,
    y: 1,
    label: 'Esquina inferior derecha'
  },
  {
    id: 's',
    x: 0,
    y: 1,
    label: 'Borde inferior'
  },
  {
    id: 'sw',
    x: -1,
    y: 1,
    label: 'Esquina inferior izquierda'
  },
  {
    id: 'w',
    x: -1,
    y: 0,
    label: 'Borde izquierdo'
  }
] as const;

export type ResizeHandle = (typeof RESIZE_HANDLES)[number]['id'];

const MIN_ELEMENT_SIZE = 16;

export function getResizeCursor(
  handleId: ResizeHandle,
  rotation: number
): string {
  const handle = RESIZE_HANDLES.find((candidate) => candidate.id === handleId)!;

  const angle = (Math.atan2(handle.y, handle.x) * 180) / Math.PI + rotation;

  const direction = ((Math.round(angle / 45) % 4) + 4) % 4;

  return ['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize'][direction];
}

export function getElementResizeTransform(
  initial: CompositionTransform,
  handleId: ResizeHandle,
  delta: DragPoint
): CompositionTransform {
  const handle = RESIZE_HANDLES.find((candidate) => candidate.id === handleId)!;

  const radians = ((initial.rotation % 360) * Math.PI) / 180;

  const cos = Math.cos(radians);
  const sin = Math.sin(radians);

  // Convertir el movimiento del puntero a los
  // ejes propios del elemento rotado.

  const localX = delta.x * cos + delta.y * sin;
  const localY = -delta.x * sin + delta.y * cos;

  const minimumWidth = Math.min(MIN_ELEMENT_SIZE, initial.width);

  const minimumHeight = Math.min(MIN_ELEMENT_SIZE, initial.height);

  let width = initial.width;
  let height = initial.height;

  const corner = handle.x !== 0 && handle.y !== 0;

  if (corner) {
    // Proyectar el desplazamiento sobre la diagonal.
    // Las esquinas conservan la relacion de aspecto.

    const diagonalX = handle.x * initial.width;
    const diagonalY = handle.y * initial.height;

    const lengthSquared = diagonalX * diagonalX + diagonalY * diagonalY;

    const requestedScale =
      1 + (localX * diagonalX + localY * diagonalY) / lengthSquared;

    const minimumScale = Math.max(
      minimumWidth / initial.width,
      minimumHeight / initial.height
    );

    const scale = Math.max(minimumScale, requestedScale);

    width = initial.width * scale;
    height = initial.height * scale;
  } else {
    if (handle.x !== 0) {
      width = Math.max(minimumWidth, initial.width + handle.x * localX);
    }

    if (handle.y !== 0) {
      height = Math.max(minimumHeight, initial.height + handle.y * localY);
    }
  }

  if (width === initial.width && height === initial.height) {
    return initial;
  }

  // Mantener fijo el extremo opuesto al control.

  const localCenterX = (handle.x * (width - initial.width)) / 2;

  const localCenterY = (handle.y * (height - initial.height)) / 2;

  const centerX =
    initial.x + initial.width / 2 + localCenterX * cos - localCenterY * sin;

  const centerY =
    initial.y + initial.height / 2 + localCenterX * sin + localCenterY * cos;

  return {
    x: centerX - width / 2,
    y: centerY - height / 2,
    width,
    height,
    rotation: initial.rotation
  };
}

function createTextResizeUpdate(
  element: CompositionTextElement,
  canvas: Pick<CompositionCanvas, 'width' | 'height'>,
  handleId: ResizeHandle,
  requested: CompositionTransform
): ElementUpdate | null {
  const initial = element.transform;

  const handle = RESIZE_HANDLES.find((candidate) => candidate.id === handleId)!;

  // Recuperar la geometria original si el puntero vuelve
  // a su posicion inicial durante el redimensionamiento.

  if (requested === initial) {
    return {
      type: 'TEXT',
      transform: initial
    };
  }

  const corner = handle.x !== 0 && handle.y !== 0;

  let transform = requested;

  let properties: NonNullable<
    Extract<ElementUpdate, { type: 'TEXT' }>['properties']
  > = {
    widthMode: 'FIXED'
  };

  if (corner) {
    // Las esquinas escalan todo el texto proporcionalmente.

    const scale = requested.width / initial.width;

    properties = {
      ...properties,
      fontSize: element.properties.fontSize * scale,
      letterSpacing: element.properties.letterSpacing * scale
    };
  } else if (handle.x === 0) {
    // Los controles verticales conservan el ancho.
    // Solo modifican la altura y adaptan la tipografia.

    transform = requested;

    let scale = requested.height / initial.height;

    function measureAtScale(value: number): number | null {
      return measureTextHeight({
        ...element,
        transform,
        properties: {
          ...element.properties,
          fontSize: element.properties.fontSize * value,
          letterSpacing: element.properties.letterSpacing * value
        }
      });
    }

    const measuredHeight = measureAtScale(scale);

    if (measuredHeight === null) {
      // Sin medicion disponible, evitar ampliar la tipografia
      // de forma que pueda quedar recortada.

      scale = Math.min(scale, 1);
    } else if (measuredHeight > transform.height) {
      // Buscar un tamano de letra que pueda distribuirse
      // dentro del ancho y la altura disponibles.

      let minimum = 0;
      let maximum = scale;

      for (let iteration = 0; iteration < 16; iteration += 1) {
        const candidate = (minimum + maximum) / 2;
        const height = measureAtScale(candidate);

        if (height !== null && height <= transform.height) {
          minimum = candidate;
        } else {
          maximum = candidate;
        }

        if (
          minimum > 0 &&
          (maximum - minimum) * element.properties.fontSize < 0.01
        ) {
          break;
        }
      }

      if (minimum <= 0) {
        return null;
      }

      scale = minimum;
    }

    properties = {
      ...properties,
      fontSize: element.properties.fontSize * scale,
      letterSpacing: element.properties.letterSpacing * scale
    };
  } else {
    // Los laterales modifican el ancho sin alterar
    // el tamano de la letra ni su espaciado.

    const minimumWidth = Math.min(
      initial.width,
      Math.max(MIN_ELEMENT_SIZE, element.properties.fontSize)
    );

    const width = Math.max(minimumWidth, requested.width);

    if (width === initial.width) {
      return {
        type: 'TEXT',
        transform: initial
      };
    }

    // Medir la altura necesaria para redistribuir el texto.

    const height =
      measureTextHeight({
        ...element,
        transform: {
          ...initial,
          width
        }
      }) ?? initial.height;

    const radians = ((initial.rotation % 360) * Math.PI) / 180;

    const cos = Math.cos(radians);
    const sin = Math.sin(radians);

    // Mantener fijo el extremo superior opuesto
    // y permitir el crecimiento vertical automatico.

    const localCenterX = (handle.x * (width - initial.width)) / 2;

    const localCenterY = (height - initial.height) / 2;

    const centerX =
      initial.x + initial.width / 2 + localCenterX * cos - localCenterY * sin;

    const centerY =
      initial.y + initial.height / 2 + localCenterX * sin + localCenterY * cos;

    transform = {
      x: centerX - width / 2,
      y: centerY - height / 2,
      width,
      height,
      rotation: initial.rotation
    };
  }

  // Impedir que el texto quede completamente
  // fuera del lienzo durante el redimensionamiento.

  const position = getElementDragPosition(transform, canvas, { x: 0, y: 0 });

  const finalTransform = {
    ...transform,
    ...position
  };

  if (
    !Object.values(finalTransform).every(Number.isFinite) ||
    (properties.fontSize !== undefined &&
      (!Number.isFinite(properties.fontSize) || properties.fontSize <= 0)) ||
    (properties.letterSpacing !== undefined &&
      !Number.isFinite(properties.letterSpacing))
  ) {
    return null;
  }

  return {
    type: 'TEXT',
    transform: finalTransform,
    properties
  };
}

export function createElementResizeUpdate(
  element: CompositionTemporalElement,
  canvas: Pick<CompositionCanvas, 'width' | 'height'>,
  handle: ResizeHandle,
  delta: DragPoint
): ElementUpdate | null {
  if (!Number.isFinite(delta.x) || !Number.isFinite(delta.y)) {
    return null;
  }

  const requested = getElementResizeTransform(element.transform, handle, delta);

  if (!Object.values(requested).every(Number.isFinite)) {
    return null;
  }

  if (element.type === 'TEXT') {
    return createTextResizeUpdate(element, canvas, handle, requested);
  }

  const ellipse =
    element.type === 'SHAPE' && element.properties.shape === 'ELLIPSE';

  const position =
    requested === element.transform
      ? {
          x: requested.x,
          y: requested.y
        }
      : getElementDragPosition(requested, canvas, { x: 0, y: 0 }, ellipse);

  const transform = {
    ...requested,
    ...position
  };

  if (element.type === 'SHAPE' && element.properties.shape === 'RECTANGLE') {
    const maximumRadius = Math.min(transform.width, transform.height) / 2;

    return {
      type: 'SHAPE',
      transform,
      properties: {
        cornerRadius: Math.min(element.properties.cornerRadius, maximumRadius)
      }
    };
  }

  const dimensionsChanged =
    transform.width !== element.transform.width ||
    transform.height !== element.transform.height;

  if (
    (element.type === 'IMAGE' || element.type === 'VIDEO') &&
    element.properties.fit === 'CONTAIN' &&
    dimensionsChanged
  ) {
    return {
      type: element.type,
      transform,
      properties: {
        fit: 'STRETCH'
      }
    };
  }

  return {
    type: element.type,
    transform
  };
}
