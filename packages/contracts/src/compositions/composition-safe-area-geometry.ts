import {
  compositionCanvasSchema,
  type CompositionCanvas
} from './composition-foundation.schema.js';

import {
  compositionSafeAreaMarginsSchema,
  type CompositionSafeAreaMargins
} from './composition-safe-area.schema.js';

import {
  compositionTransformSchema,
  type CompositionTransform
} from './composition-visual-elements.schema.js';

export type SafeAreaUnit = 'PX' | 'PERCENT';

export type CanvasDimensions = Pick<CompositionCanvas, 'width' | 'height'>;

export interface CompositionBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

const canvasDimensionsSchema = compositionCanvasSchema.pick({
  width: true,
  height: true
});

export function safeAreaMarginsToUnits(
  margins: CompositionSafeAreaMargins,
  canvas: CanvasDimensions,
  unit: SafeAreaUnit
): CompositionSafeAreaMargins {
  const validMargins = compositionSafeAreaMarginsSchema.parse(margins);
  const dimensions = canvasDimensionsSchema.parse({
    width: canvas.width,
    height: canvas.height
  });

  const horizontal = unit === 'PX' ? dimensions.width : 100;
  const vertical = unit === 'PX' ? dimensions.height : 100;

  return {
    top: validMargins.top * vertical,
    bottom: validMargins.bottom * vertical,
    left: validMargins.left * horizontal,
    right: validMargins.right * horizontal
  };
}

export function safeAreaMarginsFromUnits(
  margins: CompositionSafeAreaMargins,
  canvas: CanvasDimensions,
  unit: SafeAreaUnit
): CompositionSafeAreaMargins {
  const dimensions = canvasDimensionsSchema.parse({
    width: canvas.width,
    height: canvas.height
  });

  const horizontal = unit === 'PX' ? dimensions.width : 100;
  const vertical = unit === 'PX' ? dimensions.height : 100;

  return compositionSafeAreaMarginsSchema.parse({
    top: margins.top / vertical,
    bottom: margins.bottom / vertical,
    left: margins.left / horizontal,
    right: margins.right / horizontal
  });
}

export function getSafeAreaBounds(
  margins: CompositionSafeAreaMargins,
  canvas: CanvasDimensions
): CompositionBounds {
  const pixels = safeAreaMarginsToUnits(margins, canvas, 'PX');

  const left = pixels.left;
  const top = pixels.top;
  const right = canvas.width - pixels.right;
  const bottom = canvas.height - pixels.bottom;

  return {
    left,
    top,
    right,
    bottom,
    width: right - left,
    height: bottom - top
  };
}

export function getRotatedTransformBounds(
  transform: CompositionTransform
): CompositionBounds {
  const valid = compositionTransformSchema.parse(transform);

  const radians = ((valid.rotation % 360) * Math.PI) / 180;

  const cosine = Math.abs(Math.cos(radians));
  const sine = Math.abs(Math.sin(radians));

  const width = valid.width * cosine + valid.height * sine;

  const height = valid.width * sine + valid.height * cosine;

  const centerX = valid.x + valid.width / 2;
  const centerY = valid.y + valid.height / 2;

  return {
    left: centerX - width / 2,
    top: centerY - height / 2,
    right: centerX + width / 2,
    bottom: centerY + height / 2,
    width,
    height
  };
}
