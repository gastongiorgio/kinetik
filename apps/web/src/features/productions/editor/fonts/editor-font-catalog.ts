// Local font families and installed variants.
// Package versions are pinned in package.json and pnpm-lock.yaml.

export type EditorFontCategory =
  'SANS_SERIF' | 'DISPLAY' | 'SERIF' | 'HANDWRITING' | 'SYSTEM';

export interface LocalEditorFont {
  family: string;
  category: Exclude<EditorFontCategory, 'SYSTEM'>;
  package: string;
  version: string;
  license: string;
  normalWeights: readonly number[];
  italicWeights: readonly number[];
}

export const systemEditorFonts = [
  'Arial',
  'Calibri',
  'Georgia',
  'Tahoma',
  'Times New Roman',
  'Trebuchet MS',
  'Verdana',
  'Courier New',
  'Impact'
] as const;

export const localEditorFonts: readonly LocalEditorFont[] = [
  {
    family: 'Montserrat',
    category: 'SANS_SERIF',
    package: '@fontsource/montserrat',
    version: '5.3.1',
    license: 'OFL-1.1',
    normalWeights: [400, 600, 700],
    italicWeights: [400, 600, 700]
  },
  {
    family: 'Poppins',
    category: 'SANS_SERIF',
    package: '@fontsource/poppins',
    version: '5.3.1',
    license: 'OFL-1.1',
    normalWeights: [400, 600, 700],
    italicWeights: [400, 600, 700]
  },
  {
    family: 'Inter',
    category: 'SANS_SERIF',
    package: '@fontsource/inter',
    version: '5.3.2',
    license: 'OFL-1.1',
    normalWeights: [400, 600, 700],
    italicWeights: [400, 600, 700]
  },
  {
    family: 'Outfit',
    category: 'SANS_SERIF',
    package: '@fontsource/outfit',
    version: '5.3.1',
    license: 'OFL-1.1',
    normalWeights: [400, 600, 700],
    italicWeights: []
  },
  {
    family: 'Manrope',
    category: 'SANS_SERIF',
    package: '@fontsource/manrope',
    version: '5.3.2',
    license: 'OFL-1.1',
    normalWeights: [400, 600, 700],
    italicWeights: []
  },
  {
    family: 'DM Sans',
    category: 'SANS_SERIF',
    package: '@fontsource/dm-sans',
    version: '5.3.1',
    license: 'OFL-1.1',
    normalWeights: [400, 600, 700],
    italicWeights: [400, 600, 700]
  },
  {
    family: 'Plus Jakarta Sans',
    category: 'SANS_SERIF',
    package: '@fontsource/plus-jakarta-sans',
    version: '5.3.1',
    license: 'OFL-1.1',
    normalWeights: [400, 600, 700],
    italicWeights: [400, 600, 700]
  },
  {
    family: 'Sora',
    category: 'SANS_SERIF',
    package: '@fontsource/sora',
    version: '5.3.1',
    license: 'OFL-1.1',
    normalWeights: [400, 600, 700],
    italicWeights: []
  },
  {
    family: 'Urbanist',
    category: 'SANS_SERIF',
    package: '@fontsource/urbanist',
    version: '5.3.1',
    license: 'OFL-1.1',
    normalWeights: [400, 600, 700],
    italicWeights: [400, 600, 700]
  },
  {
    family: 'Nunito',
    category: 'SANS_SERIF',
    package: '@fontsource/nunito',
    version: '5.3.1',
    license: 'OFL-1.1',
    normalWeights: [400, 600, 700],
    italicWeights: [400, 600, 700]
  },
  {
    family: 'Anton',
    category: 'DISPLAY',
    package: '@fontsource/anton',
    version: '5.3.1',
    license: 'OFL-1.1',
    normalWeights: [400],
    italicWeights: []
  },
  {
    family: 'Bebas Neue',
    category: 'DISPLAY',
    package: '@fontsource/bebas-neue',
    version: '5.3.1',
    license: 'OFL-1.1',
    normalWeights: [400],
    italicWeights: []
  },
  {
    family: 'Oswald',
    category: 'DISPLAY',
    package: '@fontsource/oswald',
    version: '5.3.1',
    license: 'OFL-1.1',
    normalWeights: [400, 600, 700],
    italicWeights: []
  },
  {
    family: 'Barlow Condensed',
    category: 'DISPLAY',
    package: '@fontsource/barlow-condensed',
    version: '5.3.1',
    license: 'OFL-1.1',
    normalWeights: [400, 600, 700],
    italicWeights: [400, 600, 700]
  },
  {
    family: 'Archivo Black',
    category: 'DISPLAY',
    package: '@fontsource/archivo-black',
    version: '5.3.1',
    license: 'OFL-1.1',
    normalWeights: [400],
    italicWeights: []
  },
  {
    family: 'League Spartan',
    category: 'DISPLAY',
    package: '@fontsource/league-spartan',
    version: '5.3.1',
    license: 'OFL-1.1',
    normalWeights: [400, 600, 700],
    italicWeights: []
  },
  {
    family: 'Righteous',
    category: 'DISPLAY',
    package: '@fontsource/righteous',
    version: '5.3.1',
    license: 'OFL-1.1',
    normalWeights: [400],
    italicWeights: []
  },
  {
    family: 'Bungee',
    category: 'DISPLAY',
    package: '@fontsource/bungee',
    version: '5.3.1',
    license: 'OFL-1.1',
    normalWeights: [400],
    italicWeights: []
  },
  {
    family: 'Playfair Display',
    category: 'SERIF',
    package: '@fontsource/playfair-display',
    version: '5.3.1',
    license: 'OFL-1.1',
    normalWeights: [400, 600, 700],
    italicWeights: [400, 600, 700]
  },
  {
    family: 'Cormorant Garamond',
    category: 'SERIF',
    package: '@fontsource/cormorant-garamond',
    version: '5.3.1',
    license: 'OFL-1.1',
    normalWeights: [400, 600, 700],
    italicWeights: [400, 600, 700]
  },
  {
    family: 'Cinzel',
    category: 'SERIF',
    package: '@fontsource/cinzel',
    version: '5.3.1',
    license: 'OFL-1.1',
    normalWeights: [400, 600, 700],
    italicWeights: []
  },
  {
    family: 'Bodoni Moda',
    category: 'SERIF',
    package: '@fontsource/bodoni-moda',
    version: '5.3.1',
    license: 'OFL-1.1',
    normalWeights: [400, 600, 700],
    italicWeights: [400, 600, 700]
  },
  {
    family: 'Lora',
    category: 'SERIF',
    package: '@fontsource/lora',
    version: '5.3.1',
    license: 'OFL-1.1',
    normalWeights: [400, 600, 700],
    italicWeights: [400, 600, 700]
  },
  {
    family: 'Fraunces',
    category: 'SERIF',
    package: '@fontsource/fraunces',
    version: '5.3.2',
    license: 'OFL-1.1',
    normalWeights: [400, 600, 700],
    italicWeights: [400, 600, 700]
  },
  {
    family: 'Dancing Script',
    category: 'HANDWRITING',
    package: '@fontsource/dancing-script',
    version: '5.3.1',
    license: 'OFL-1.1',
    normalWeights: [400, 600, 700],
    italicWeights: []
  },
  {
    family: 'Caveat',
    category: 'HANDWRITING',
    package: '@fontsource/caveat',
    version: '5.3.1',
    license: 'OFL-1.1',
    normalWeights: [400, 600, 700],
    italicWeights: []
  },
  {
    family: 'Pacifico',
    category: 'HANDWRITING',
    package: '@fontsource/pacifico',
    version: '5.3.1',
    license: 'OFL-1.1',
    normalWeights: [400],
    italicWeights: []
  },
  {
    family: 'Satisfy',
    category: 'HANDWRITING',
    package: '@fontsource/satisfy',
    version: '5.3.1',
    license: 'Apache-2.0',
    normalWeights: [400],
    italicWeights: []
  },
  {
    family: 'Kalam',
    category: 'HANDWRITING',
    package: '@fontsource/kalam',
    version: '5.3.1',
    license: 'OFL-1.1',
    normalWeights: [400, 700],
    italicWeights: []
  },
  {
    family: 'Sacramento',
    category: 'HANDWRITING',
    package: '@fontsource/sacramento',
    version: '5.3.1',
    license: 'OFL-1.1',
    normalWeights: [400],
    italicWeights: []
  }
];
