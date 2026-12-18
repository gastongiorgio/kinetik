import type { CSSProperties } from 'react';

import type { CompositionTransform } from '@kinetik/contracts';

/**
 * Convierte una medida del lienzo real a unidades proporcionales
 * respecto del ancho del contenedor visual.
 */
export function canvasUnit(value: number, canvasWidth: number): string {
  return `${(value / canvasWidth) * 100}cqw`;
}

/**
 * Proyecta la geometría de un elemento sobre el lienzo sin modificar
 * sus coordenadas ni dimensiones originales.
 */
export function getCompositionElementPosition(
  transform: CompositionTransform,
  canvasWidth: number,
  canvasHeight: number
): CSSProperties {
  return {
    left: `${(transform.x / canvasWidth) * 100}%`,
    top: `${(transform.y / canvasHeight) * 100}%`,
    width: `${(transform.width / canvasWidth) * 100}%`,
    height: `${(transform.height / canvasHeight) * 100}%`,
    transform: `rotate(${transform.rotation}deg)`
  };
}
