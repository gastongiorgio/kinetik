import {
  evaluateSafeArea,
  resolveSafeAreaPolicy,
  suggestSafeAreaCorrection,
  type CompositionCanvas,
  type CompositionSafeArea,
  type CompositionTemporalElement,
  type CompositionTransform
} from '@kinetik/contracts';

import {
  applyElementUpdate,
  type ElementUpdate
} from '../editor-element-update';

import type { DragPoint } from './editor-element-drag';

import {
  createElementResizeUpdate,
  type ResizeHandle
} from './editor-element-resize';

import { measureTextHeight } from './editor-text-layout';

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

interface SafeAreaTransformPreview {
  element: CompositionTemporalElement;
  changes: ElementUpdate;
}

function hasGeometryChanged(
  initial: CompositionTransform,
  requested: CompositionTransform
): boolean {
  return (
    initial.x !== requested.x ||
    initial.y !== requested.y ||
    initial.width !== requested.width ||
    initial.height !== requested.height ||
    initial.rotation !== requested.rotation
  );
}

export function resolveSafeAreaTransformPreview(
  canvas: CompositionCanvas,
  safeArea: CompositionSafeArea,
  element: CompositionTemporalElement,
  changes: ElementUpdate
): SafeAreaTransformPreview | null {
  const candidate = applyElementUpdate(element, changes);

  if (!candidate) {
    return null;
  }

  if (!hasGeometryChanged(element.transform, candidate.transform)) {
    return {
      element: candidate,
      changes
    };
  }

  const constrained = constrainSafeAreaTransform(
    canvas,
    safeArea,
    element,
    candidate.transform
  );

  if (!constrained) {
    return null;
  }

  if (!hasGeometryChanged(candidate.transform, constrained)) {
    return {
      element: candidate,
      changes
    };
  }

  const adjustedChanges: ElementUpdate = {
    ...changes,
    transform: constrained
  };

  const adjusted = applyElementUpdate(element, adjustedChanges);

  return adjusted
    ? {
        element: adjusted,
        changes: adjustedChanges
      }
    : null;
}

export function resolveSafeAreaResizePreview(
  canvas: CompositionCanvas,
  safeArea: CompositionSafeArea,
  element: CompositionTemporalElement,
  handle: ResizeHandle,
  delta: DragPoint
): SafeAreaTransformPreview | null {
  const changes = createElementResizeUpdate(element, canvas, handle, delta);

  if (!changes) {
    return null;
  }

  const preview = resolveSafeAreaTransformPreview(
    canvas,
    safeArea,
    element,
    changes
  );

  if (
    !safeArea.enabled ||
    element.type === 'TEXT' ||
    resolveSafeAreaPolicy(
      element.type,
      element.safeAreaPolicy,
      safeArea.defaultPolicy
    ) !== 'ENFORCE'
  ) {
    return preview;
  }

  function fits(transform: CompositionTransform): boolean {
    const evaluation = evaluateSafeArea({
      canvas,
      safeArea,
      transform,
      policy: 'ENFORCE'
    });

    return (
      evaluation.status !== 'ADJUSTABLE' && evaluation.status !== 'CONFLICT'
    );
  }

  // Los elementos que ya presentan conflictos deben
  // conservar la posibilidad de corregir su geometria.
  if (!fits(element.transform)) {
    return preview;
  }

  const requested = applyElementUpdate(element, changes);

  if (!requested) {
    return null;
  }

  if (fits(requested.transform)) {
    return preview;
  }

  // Limitar el desplazamiento del control de tamano.
  // Conservar el extremo opuesto y reutilizar las reglas
  // habituales de proporcion y propiedades del elemento.
  let minimum = 0;
  let maximum = 1;

  let accepted: SafeAreaTransformPreview = {
    element,
    changes: {
      type: element.type,
      transform: element.transform
    }
  };

  for (let iteration = 0; iteration < 20; iteration += 1) {
    const fraction = (minimum + maximum) / 2;

    const partial = createElementResizeUpdate(element, canvas, handle, {
      x: delta.x * fraction,
      y: delta.y * fraction
    });

    const candidate = partial ? applyElementUpdate(element, partial) : null;

    if (partial && candidate && fits(candidate.transform)) {
      minimum = fraction;

      accepted = {
        element: candidate,
        changes: partial
      };
    } else {
      maximum = fraction;
    }
  }

  return accepted;
}

export function createSafeAreaCorrectionUpdate(
  canvas: CompositionCanvas,
  safeArea: CompositionSafeArea,
  element: CompositionTemporalElement
): ElementUpdate | null {
  if (element.locked || !element.visible || element.opacity <= 0) {
    return null;
  }

  const policy = resolveSafeAreaPolicy(
    element.type,
    element.safeAreaPolicy,
    safeArea.defaultPolicy
  );

  let correction = suggestSafeAreaCorrection({
    canvas,
    safeArea,
    transform: element.transform,
    policy
  });

  if (!correction) {
    return null;
  }

  function validate(changes: ElementUpdate): ElementUpdate | null {
    const candidate = applyElementUpdate(element, changes);

    if (!candidate) {
      return null;
    }

    const verification = evaluateSafeArea({
      canvas,
      safeArea,
      transform: candidate.transform,
      policy: 'ENFORCE'
    });

    return verification.status === 'WITHIN' ? changes : null;
  }

  if (correction.scale === 1) {
    return validate({
      type: element.type,
      transform: correction.transform
    });
  }

  if (element.type === 'TEXT') {
    let currentFontSize = element.properties.fontSize;
    let currentLetterSpacing = element.properties.letterSpacing;

    // Comprobar el texto real despues de cada reduccion,
    // incluyendo diferencias de medicion y redistribucion.
    for (let iteration = 0; iteration < 6; iteration += 1) {
      const fontSize = currentFontSize * correction.scale;
      const letterSpacing = currentLetterSpacing * correction.scale;

      const changes: ElementUpdate = {
        type: 'TEXT',
        transform: correction.transform,
        properties: {
          fontSize,
          letterSpacing,
          widthMode: element.properties.widthMode ?? 'FIXED'
        }
      };

      const candidate = applyElementUpdate(element, changes);

      if (!candidate || candidate.type !== 'TEXT') {
        return null;
      }

      const measuredHeight = measureTextHeight(candidate);

      if (measuredHeight === null) {
        return null;
      }

      const transform = {
        ...candidate.transform,
        height: Math.max(candidate.transform.height, measuredHeight)
      };

      const evaluation = evaluateSafeArea({
        canvas,
        safeArea,
        transform,
        policy: 'ENFORCE'
      });

      if (evaluation.status === 'WITHIN') {
        return validate({
          ...changes,
          transform
        });
      }

      if (evaluation.status === 'ADJUSTABLE' && evaluation.suggestedTransform) {
        return validate({
          ...changes,
          transform: evaluation.suggestedTransform
        });
      }

      const next = suggestSafeAreaCorrection({
        canvas,
        safeArea,
        transform,
        policy
      });

      if (!next || next.scale >= 1) {
        return null;
      }

      correction = next;
      currentFontSize = fontSize;
      currentLetterSpacing = letterSpacing;
    }

    // No aplicar cambios parciales si el texto completo
    // no puede acomodarse correctamente.
    return null;
  }

  if (element.type === 'SHAPE' && element.properties.shape === 'RECTANGLE') {
    return validate({
      type: 'SHAPE',
      transform: correction.transform,
      properties: {
        cornerRadius: element.properties.cornerRadius * correction.scale
      }
    });
  }

  return validate({
    type: element.type,
    transform: correction.transform
  });
}
