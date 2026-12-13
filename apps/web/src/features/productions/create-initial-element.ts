import type {
  CompositionCanvas,
  CompositionShapeElement,
  CompositionTextElement
} from '@kinetik/contracts';

export type InitialElementKind = 'TEXT' | 'RECTANGLE' | 'ELLIPSE';

const elementNames: Record<InitialElementKind, string> = {
  TEXT: 'Texto',
  RECTANGLE: 'Rectángulo',
  ELLIPSE: 'Elipse'
};

function getNextElementName(
  kind: InitialElementKind,
  existingNames: readonly string[]
): string {
  const prefix = elementNames[kind];
  const names = new Set(existingNames);
  let index = 1;

  while (names.has(`${prefix} ${index}`)) {
    index += 1;
  }

  return `${prefix} ${index}`;
}

function getContrastColor(backgroundColor: string): string {
  const channels = [1, 3, 5].map((offset) => {
    const value =
      Number.parseInt(backgroundColor.slice(offset, offset + 2), 16) / 255;

    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });

  const luminance =
    0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];

  return luminance > 0.179 ? '#000000' : '#FFFFFF';
}

export function createInitialElement(
  canvas: CompositionCanvas,
  kind: InitialElementKind,
  id: string,
  existingNames: readonly string[]
): CompositionTextElement | CompositionShapeElement {
  const shortestSide = Math.min(canvas.width, canvas.height);
  const color = getContrastColor(canvas.backgroundColor);

  const width =
    kind === 'TEXT'
      ? canvas.width * 0.7
      : kind === 'RECTANGLE'
        ? shortestSide * 0.45
        : shortestSide * 0.3;

  const height = kind === 'TEXT' ? canvas.height * 0.18 : shortestSide * 0.3;

  const base = {
    id,
    name: getNextElementName(kind, existingNames),
    transform: {
      x: (canvas.width - width) / 2,
      y: (canvas.height - height) / 2,
      width,
      height,
      rotation: 0
    },
    opacity: 1,
    visible: true
  };

  if (kind === 'TEXT') {
    return {
      ...base,
      type: 'TEXT',
      properties: {
        widthMode: 'AUTO',
        text: 'Escribí tu texto',
        fontFamily: 'Arial',
        fontSize: shortestSide * 0.06,
        fontWeight: 400,
        fontStyle: 'NORMAL',
        color,
        alignment: 'CENTER',
        verticalAlignment: 'MIDDLE',
        lineHeight: 1.2,
        letterSpacing: 0
      }
    };
  }

  return {
    ...base,
    type: 'SHAPE',
    properties:
      kind === 'RECTANGLE'
        ? {
            shape: 'RECTANGLE',
            fillColor: color,
            stroke: null,
            cornerRadius: 0
          }
        : {
            shape: 'ELLIPSE',
            fillColor: color,
            stroke: null
          }
  };
}
