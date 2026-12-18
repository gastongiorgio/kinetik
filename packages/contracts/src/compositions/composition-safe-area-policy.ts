import type { CompositionDocument } from './composition-document.schema.js';

import type { CompositionTemporalElement } from './composition-temporal-elements.schema.js';

import type {
  CompositionSafeArea,
  CompositionSafeAreaPolicy
} from './composition-safe-area.schema.js';

import type { CompositionTemporalElementType } from './composition-temporal-elements.schema.js';

import {
  compositionTransformSchema,
  type CompositionTransform
} from './composition-visual-elements.schema.js';

import {
  getRotatedTransformBounds,
  getSafeAreaBounds,
  type CanvasDimensions
} from './composition-safe-area-geometry.js';

const EPSILON = 0.000001;

export type SafeAreaElementKind = CompositionTemporalElementType | 'SUBTITLE';

export type SafeAreaEvaluationStatus =
  'INACTIVE' | 'FREE' | 'WITHIN' | 'WARNING' | 'ADJUSTABLE' | 'CONFLICT';

export interface SafeAreaOverflow {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface SafeAreaEvaluation {
  policy: CompositionSafeAreaPolicy;
  status: SafeAreaEvaluationStatus;
  overflow: SafeAreaOverflow;
  suggestedTransform: CompositionTransform | null;
}

export interface SafeAreaEvaluationOptions {
  canvas: CanvasDimensions;
  safeArea: CompositionSafeArea;
  transform: CompositionTransform;
  policy: CompositionSafeAreaPolicy;
}

function emptyOverflow(): SafeAreaOverflow {
  return {
    top: 0,
    bottom: 0,
    left: 0,
    right: 0
  };
}

function positiveOverflow(value: number): number {
  return value > EPSILON ? value : 0;
}

export function resolveSafeAreaPolicy(
  kind: SafeAreaElementKind,
  explicitPolicy?: CompositionSafeAreaPolicy,
  defaultPolicy?: CompositionSafeAreaPolicy
): CompositionSafeAreaPolicy {
  if (explicitPolicy !== undefined) {
    return explicitPolicy;
  }

  if (defaultPolicy !== undefined) {
    return defaultPolicy;
  }

  return kind === 'TEXT' || kind === 'SUBTITLE' ? 'WARN' : 'FREE';
}

export function evaluateSafeArea({
  canvas,
  safeArea,
  transform,
  policy
}: SafeAreaEvaluationOptions): SafeAreaEvaluation {
  const initial: SafeAreaEvaluation = {
    policy,
    status: 'INACTIVE',
    overflow: emptyOverflow(),
    suggestedTransform: null
  };

  if (!safeArea.enabled) {
    return initial;
  }

  if (policy === 'FREE') {
    return {
      ...initial,
      status: 'FREE'
    };
  }

  const safe = getSafeAreaBounds(safeArea.margins, canvas);

  const bounds = getRotatedTransformBounds(transform);

  const overflow: SafeAreaOverflow = {
    top: positiveOverflow(safe.top - bounds.top),
    bottom: positiveOverflow(bounds.bottom - safe.bottom),
    left: positiveOverflow(safe.left - bounds.left),
    right: positiveOverflow(bounds.right - safe.right)
  };

  if (Object.values(overflow).every((value) => value === 0)) {
    return {
      ...initial,
      status: 'WITHIN'
    };
  }

  if (policy === 'WARN') {
    return {
      ...initial,
      status: 'WARNING',
      overflow
    };
  }

  if (
    bounds.width > safe.width + EPSILON ||
    bounds.height > safe.height + EPSILON
  ) {
    return {
      ...initial,
      status: 'CONFLICT',
      overflow
    };
  }

  const deltaX = overflow.left - overflow.right;
  const deltaY = overflow.top - overflow.bottom;

  const suggestedTransform: CompositionTransform = {
    ...transform,
    x: transform.x + deltaX,
    y: transform.y + deltaY
  };

  return {
    ...initial,
    status: 'ADJUSTABLE',
    overflow,
    suggestedTransform
  };
}

export interface SafeAreaCorrection {
  transform: CompositionTransform;
  scale: number;
}

export function suggestSafeAreaCorrection(
  options: SafeAreaEvaluationOptions
): SafeAreaCorrection | null {
  if (!options.safeArea.enabled || options.policy === 'FREE') {
    return null;
  }

  // Una correccion solicitada puede resolver tanto una
  // advertencia como una restriccion obligatoria sin
  // modificar la politica configurada.
  const enforced: SafeAreaEvaluationOptions = {
    ...options,
    policy: 'ENFORCE'
  };

  const initial = evaluateSafeArea(enforced);

  if (initial.status === 'WITHIN') {
    return null;
  }

  let scale = 1;
  let transform: CompositionTransform;

  if (initial.status === 'ADJUSTABLE') {
    if (!initial.suggestedTransform) {
      return null;
    }

    transform = initial.suggestedTransform;
  } else if (initial.status === 'CONFLICT') {
    const safe = getSafeAreaBounds(options.safeArea.margins, options.canvas);

    const bounds = getRotatedTransformBounds(options.transform);

    scale = Math.min(1, safe.width / bounds.width, safe.height / bounds.height);

    if (!Number.isFinite(scale) || scale <= 0 || scale >= 1) {
      return null;
    }

    const width = options.transform.width * scale;
    const height = options.transform.height * scale;

    // Reducir alrededor del centro original antes de
    // aplicar el menor desplazamiento necesario.
    transform = {
      ...options.transform,
      x: options.transform.x + (options.transform.width - width) / 2,
      y: options.transform.y + (options.transform.height - height) / 2,
      width,
      height
    };

    const scaled = compositionTransformSchema.safeParse(transform);

    if (!scaled.success) {
      return null;
    }

    const evaluation = evaluateSafeArea({
      ...enforced,
      transform: scaled.data
    });

    if (evaluation.status === 'ADJUSTABLE' && evaluation.suggestedTransform) {
      transform = evaluation.suggestedTransform;
    } else if (evaluation.status !== 'WITHIN') {
      return null;
    }
  } else {
    return null;
  }

  const valid = compositionTransformSchema.safeParse(transform);

  if (!valid.success) {
    return null;
  }

  // No devolver una correccion que conserve un conflicto.
  const verification = evaluateSafeArea({
    ...enforced,
    transform: valid.data
  });

  if (verification.status !== 'WITHIN') {
    return null;
  }

  return {
    transform: valid.data,
    scale
  };
}

function removePolicyOverride<
  T extends { safeAreaPolicy?: CompositionSafeAreaPolicy }
>(value: T): T {
  if (value.safeAreaPolicy === undefined) {
    return value;
  }

  const result = { ...value };

  delete result.safeAreaPolicy;

  return result;
}

function resetVisualPolicy<T extends CompositionTemporalElement>(
  element: T
): T {
  return element.locked ? element : removePolicyOverride(element);
}

export function clearSafeAreaPolicyOverrides(
  composition: CompositionDocument
): CompositionDocument {
  if (composition.mode === 'STATIC') {
    return {
      ...composition,
      pages: composition.pages.map((page) => ({
        ...page,
        layers: page.layers.map((layer) => ({
          ...layer,
          element: resetVisualPolicy(layer.element)
        }))
      }))
    };
  }

  return {
    ...composition,
    scenes: composition.scenes.map((scene) => ({
      ...scene,
      layers: scene.layers.map((layer) => ({
        ...layer,
        element: resetVisualPolicy(layer.element)
      }))
    })),
    tracks: composition.tracks.map((track) => {
      if (track.type === 'OVERLAY') {
        return {
          ...track,
          items: track.items.map((item) => ({
            ...item,
            element: resetVisualPolicy(item.element)
          }))
        };
      }

      if (track.type === 'SUBTITLE') {
        return {
          ...track,
          style: removePolicyOverride(track.style)
        };
      }

      return track;
    })
  };
}
