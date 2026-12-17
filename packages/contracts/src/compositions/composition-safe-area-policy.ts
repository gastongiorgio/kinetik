import type { CompositionDocument } from './composition-document.schema.js';

import type { CompositionTemporalElement } from './composition-temporal-elements.schema.js';

import type {
  CompositionSafeArea,
  CompositionSafeAreaPolicy
} from './composition-safe-area.schema.js';

import type { CompositionTemporalElementType } from './composition-temporal-elements.schema.js';

import type { CompositionTransform } from './composition-visual-elements.schema.js';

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
