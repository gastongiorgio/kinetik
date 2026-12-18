import {
  evaluateSafeArea,
  resolveSafeAreaPolicy,
  type CompositionCanvas,
  type CompositionSafeArea,
  type CompositionTemporalElement,
  type CompositionTransform
} from '@kinetik/contracts';

export function constrainSafeAreaTransform(
  canvas: CompositionCanvas,
  safeArea: CompositionSafeArea,
  element: CompositionTemporalElement,
  requested: CompositionTransform
): CompositionTransform | null {
  if (!safeArea.enabled) {
    return requested;
  }

  const policy = resolveSafeAreaPolicy(
    element.type,
    element.safeAreaPolicy,
    safeArea.defaultPolicy
  );

  if (policy !== 'ENFORCE') {
    return requested;
  }

  const evaluation = evaluateSafeArea({
    canvas,
    safeArea,
    transform: requested,
    policy
  });

  if (evaluation.status === 'ADJUSTABLE') {
    return evaluation.suggestedTransform;
  }

  if (evaluation.status === 'CONFLICT') {
    const initial = evaluateSafeArea({
      canvas,
      safeArea,
      transform: element.transform,
      policy
    });

    // Preserve the ability to repair existing size conflicts.
    // Do not introduce a new size conflict through editing.
    return initial.status === 'CONFLICT' ? requested : null;
  }

  return requested;
}
