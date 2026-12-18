import {
  evaluateSafeArea,
  getSafeAreaBounds,
  resolveSafeAreaPolicy,
  type CanvasDimensions,
  type CompositionSafeArea,
  type CompositionTextElement,
  type CompositionTransform
} from '@kinetik/contracts';

import { isEditorFontReady } from './fonts/editor-font-loading';

interface TextSize {
  width: number;
  height: number;
}

export function hasTextLayoutChanged(
  previous: CompositionTextElement,
  next: CompositionTextElement
): boolean {
  const before = previous.properties;
  const after = next.properties;

  return (
    before.text !== after.text ||
    before.fontFamily !== after.fontFamily ||
    before.fontSize !== after.fontSize ||
    before.fontWeight !== after.fontWeight ||
    before.fontStyle !== after.fontStyle ||
    before.lineHeight !== after.lineHeight ||
    before.letterSpacing !== after.letterSpacing ||
    previous.transform.width !== next.transform.width
  );
}

function measureTextBox(
  element: CompositionTextElement,
  naturalWidth = false
): TextSize | null {
  if (typeof document === 'undefined' || !document.body) {
    return null;
  }

  const properties = element.properties;

  if (!isEditorFontReady(properties, properties.text)) {
    return null;
  }

  const measurement = document.createElement('div');

  if (naturalWidth) {
    measurement.dataset.editorTextNaturalWidth = 'true';
  } else {
    measurement.dataset.editorTextMeasure = 'true';
  }

  measurement.setAttribute('aria-hidden', 'true');

  // Conservar las lineas vacias finales.
  // El caracter auxiliar no se guarda en la composicion.

  measurement.textContent =
    properties.text === '' || properties.text.endsWith('\n')
      ? `${properties.text}\u200B`
      : properties.text;

  Object.assign(measurement.style, {
    position: 'fixed',
    top: '0',
    left: '0',
    visibility: 'hidden',
    pointerEvents: 'none',
    display: 'block',
    boxSizing: 'border-box',
    width: naturalWidth ? 'max-content' : `${element.transform.width}px`,
    height: 'auto',
    minWidth: '0',
    minHeight: '0',
    maxWidth: 'none',
    maxHeight: 'none',
    margin: '0',
    padding: '0',
    border: '0',
    overflow: 'visible',
    whiteSpace: naturalWidth ? 'pre' : 'pre-wrap',
    overflowWrap: naturalWidth ? 'normal' : 'break-word',
    wordBreak: 'normal',
    fontFamily: properties.fontFamily,
    fontSize: `${properties.fontSize}px`,
    fontWeight: String(properties.fontWeight),
    fontStyle: properties.fontStyle === 'ITALIC' ? 'italic' : 'normal',
    fontSynthesis: 'none',
    lineHeight: String(properties.lineHeight),
    letterSpacing: `${properties.letterSpacing}px`
  });

  document.body.appendChild(measurement);

  try {
    const bounds = measurement.getBoundingClientRect();

    if (!Number.isFinite(bounds.height) || bounds.height <= 0) {
      return null;
    }

    return {
      width: bounds.width,
      height: bounds.height
    };
  } finally {
    measurement.remove();
  }
}

export function measureNaturalTextWidth(
  element: CompositionTextElement,
  maximumWidth: number
): number | null {
  const measured = measureTextBox(element, true);

  if (!measured || !Number.isFinite(measured.width) || maximumWidth <= 0) {
    return null;
  }

  const minimumWidth = element.properties.fontSize * 0.5;

  return Math.min(
    maximumWidth,
    Math.ceil(Math.max(minimumWidth, measured.width))
  );
}

export function measureTextHeight(
  element: CompositionTextElement
): number | null {
  const measured = measureTextBox(element);

  if (!measured) {
    return null;
  }

  return Math.ceil(
    Math.max(
      measured.height,
      element.properties.fontSize * element.properties.lineHeight
    )
  );
}

export function measureInitialTextSize(
  element: CompositionTextElement,
  maximumWidth: number
): TextSize | null {
  const width = measureNaturalTextWidth(element, maximumWidth);

  if (width === null) {
    return null;
  }

  const height = measureTextHeight({
    ...element,
    transform: {
      ...element.transform,
      width
    }
  });

  return height === null ? null : { width, height };
}

export function usesNaturalTextWidth(
  element: CompositionTextElement,
  canvasWidth: number
): boolean {
  if (element.properties.widthMode !== undefined) {
    return element.properties.widthMode === 'AUTO';
  }

  const naturalWidth = measureNaturalTextWidth(element, canvasWidth);

  const initialWidth = canvasWidth * 0.7;

  return (
    Math.abs(element.transform.width - initialWidth) < 1 ||
    (naturalWidth !== null &&
      Math.abs(element.transform.width - naturalWidth) < 1)
  );
}

export function measureTextLayout(
  element: CompositionTextElement,
  canvas: CanvasDimensions,
  safeArea: CompositionSafeArea,
  naturalWidth: boolean
): CompositionTransform | null {
  const enforce =
    safeArea.enabled &&
    resolveSafeAreaPolicy(
      element.type,
      element.safeAreaPolicy,
      safeArea.defaultPolicy
    ) === 'ENFORCE';

  let maximumWidth = canvas.width;

  if (enforce && naturalWidth) {
    const bounds = getSafeAreaBounds(safeArea.margins, canvas);

    const radians = ((element.transform.rotation % 360) * Math.PI) / 180;

    const cosine = Math.abs(Math.cos(radians));
    const sine = Math.abs(Math.sin(radians));

    const horizontalLimit =
      cosine > 0.000001 ? bounds.width / cosine : Number.POSITIVE_INFINITY;

    const verticalLimit =
      sine > 0.000001 ? bounds.height / sine : Number.POSITIVE_INFINITY;

    maximumWidth = Math.min(maximumWidth, horizontalLimit, verticalLimit);
  }

  const width = naturalWidth
    ? (measureNaturalTextWidth(element, maximumWidth) ??
      element.transform.width)
    : element.transform.width;

  const height = measureTextHeight({
    ...element,
    transform: {
      ...element.transform,
      width
    }
  });

  if (height === null) {
    return null;
  }

  const transform: CompositionTransform = {
    ...element.transform,
    width,
    height
  };

  if (!enforce) {
    return transform;
  }

  const evaluation = evaluateSafeArea({
    canvas,
    safeArea,
    transform,
    policy: 'ENFORCE'
  });

  if (evaluation.status === 'ADJUSTABLE' && evaluation.suggestedTransform) {
    return evaluation.suggestedTransform;
  }

  // No descartar el contenido ni reducir arbitrariamente
  // la tipografia cuando el texto no pueda acomodarse.
  // El conflicto permanece visible para su resolucion.
  return transform;
}
