import { useEffect, useState } from 'react';

import type {
  CompositionTemporalElement,
  CompositionTextElement
} from '@kinetik/contracts';

import { localEditorFonts } from './editor-font-catalog';

type FontVariant = Pick<
  CompositionTextElement['properties'],
  'fontFamily' | 'fontWeight' | 'fontStyle'
>;

const sampleText =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789 ÁÉÍÓÚ áéíóú Ññ Üü ¿? ¡!';

export function isLocalEditorFont(family: string): boolean {
  return localEditorFonts.some((font) => font.family === family);
}

function getFontSet(): FontFaceSet | null {
  if (
    typeof document === 'undefined' ||
    !document.fonts ||
    typeof document.fonts.load !== 'function' ||
    typeof document.fonts.check !== 'function'
  ) {
    return null;
  }

  return document.fonts;
}

function getFontDescriptor(variant: FontVariant): string {
  const style = variant.fontStyle === 'ITALIC' ? 'italic' : 'normal';

  return `${style} ${variant.fontWeight} 16px ${JSON.stringify(variant.fontFamily)}`;
}

export function isEditorFontReady(variant: FontVariant, text = ''): boolean {
  const fonts = getFontSet();

  if (!fonts || !isLocalEditorFont(variant.fontFamily)) {
    return true;
  }

  return fonts.check(getFontDescriptor(variant), `${sampleText} ${text}`);
}

export async function loadEditorFont(
  variant: FontVariant,
  text = ''
): Promise<boolean> {
  const fonts = getFontSet();

  if (!fonts || !isLocalEditorFont(variant.fontFamily)) {
    return true;
  }

  try {
    const descriptor = getFontDescriptor(variant);
    const characters = `${sampleText} ${text}`;

    const loaded = await fonts.load(descriptor, characters);

    return loaded.length > 0 && fonts.check(descriptor, characters);
  } catch {
    return false;
  }
}

export function useActiveEditorFonts(
  elements: readonly CompositionTemporalElement[]
) {
  const variants = new Map<string, FontVariant>();

  for (const element of elements) {
    if (
      element.type !== 'TEXT' ||
      !isLocalEditorFont(element.properties.fontFamily)
    ) {
      continue;
    }

    const variant: FontVariant = {
      fontFamily: element.properties.fontFamily,
      fontWeight: element.properties.fontWeight,
      fontStyle: element.properties.fontStyle
    };

    variants.set(getFontDescriptor(variant), variant);
  }

  const required = [...variants.values()];

  const signature = JSON.stringify(
    required.sort((first, second) =>
      getFontDescriptor(first).localeCompare(getFontDescriptor(second))
    )
  );

  const [result, setResult] = useState<{
    signature: string;
    success: boolean;
  } | null>(null);

  const ready = required.every((variant) => isEditorFontReady(variant));

  useEffect(() => {
    const fonts = JSON.parse(signature) as FontVariant[];

    if (fonts.every((variant) => isEditorFontReady(variant))) {
      return;
    }

    let active = true;

    void Promise.all(fonts.map((variant) => loadEditorFont(variant))).then(
      (loaded) => {
        if (active) {
          setResult({
            signature,
            success: loaded.every(Boolean)
          });
        }
      }
    );

    return () => {
      active = false;
    };
  }, [signature]);

  const settled = result?.signature === signature;

  return {
    pending: !ready && !settled,
    failed: !ready && settled && !result.success
  };
}
