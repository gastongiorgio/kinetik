import type { SubtitleGroup, TranscriptionWord } from '@kinetik/contracts';

// Algoritmo de segmentación semántica validado en POC-013.
// Las reglas lingüísticas están orientadas al español.

const MAX_CHARACTERS = 48;
const TARGET_CHARACTERS = 24;
const TARGET_MIN_DURATION_MS = 1000;
const TARGET_MAX_DURATION_MS = 3500;
const PREFERRED_PAUSE_MS = 250;
const MAX_GAP_MS = 600;

// Palabras que normalmente requieren continuidad.
const PROTECTED_WORDS = new Set(
  'a al de del en con por para sin sobre entre hacia desde hasta durante contra según el la los las un una unos unas mi mis tu tus su sus nuestro nuestra nuestros nuestras este esta estos estas ese esa esos esas aquel aquella aquellos aquellas que quien quienes cuyo cuya cuyos cuyas lo le les me te se nos os no muy más tan cada y e o u ni pero sino aunque porque si como cómo cuánto cuánta cuántos cuántas apenas'.split(
    ' '
  )
);

// Conectores que pueden introducir una nueva unidad de sentido.
const CONNECTORS = new Set(
  'y e o u ni pero sino aunque porque si apenas mientras cuando para'.split(' ')
);

// Evita separar cantidades de sus unidades.
const NUMERIC_UNITS = new Set(
  'dólar dólares peso pesos euro euros centavo centavos por ciento % mil millones millón'.split(
    ' '
  )
);

const ABBREVIATIONS = new Set(['sr', 'sra', 'dr', 'dra', 'etc', 'ud', 'uds']);

/**
 * Normaliza una palabra únicamente para evaluar reglas lingüísticas.
 * El texto original se conserva en los subtítulos resultantes.
 */
function normalizeWord(text: string): string {
  return text.toLowerCase().replace(/^[¿¡([«“"‘]+|[.,;:?!…)\]»”"’]+$/g, '');
}

function isSentenceEnd(text: string): boolean {
  return (
    /[.?!…]+[)\]»”"']*$/.test(text) && !ABBREVIATIONS.has(normalizeWord(text))
  );
}

function isClauseEnd(text: string): boolean {
  return /[,;:][)\]»”"']*$/.test(text);
}

/**
 * Valida los intervalos sin modificar las palabras originales.
 */
function validateWords(words: readonly TranscriptionWord[]): void {
  if (words.length === 0) {
    throw new Error('No subtitle words to segment.');
  }

  let previousEnd = 0;

  for (const word of words) {
    if (
      typeof word.text !== 'string' ||
      !word.text.trim() ||
      word.text !== word.text.trim() ||
      !Number.isSafeInteger(word.startMs) ||
      !Number.isSafeInteger(word.endMs) ||
      word.startMs < 0 ||
      word.endMs <= word.startMs ||
      word.startMs < previousEnd
    ) {
      throw new Error('Invalid subtitle word.');
    }

    previousEnd = word.endMs;
  }
}

/**
 * Evalúa la conveniencia de terminar un bloque
 * entre dos palabras consecutivas.
 */
function boundaryCost(
  current: TranscriptionWord,
  next: TranscriptionWord
): number {
  if (isSentenceEnd(current.text)) {
    return 0;
  }

  const currentWord = normalizeWord(current.text);
  const nextWord = normalizeWord(next.text);
  const gap = next.startMs - current.endMs;

  let cost: number;

  if (isClauseEnd(current.text)) {
    cost = -7;
  } else if (CONNECTORS.has(nextWord)) {
    cost = -5;
  } else if (gap >= PREFERRED_PAUSE_MS) {
    cost = -4;
  } else {
    cost = 12;
  }

  if (PROTECTED_WORDS.has(currentWord)) {
    cost += 35;
  }

  if (/\d$/.test(currentWord) && NUMERIC_UNITS.has(nextWord)) {
    cost += 35;
  }

  return cost;
}

/**
 * Evalúa longitud, duración y legibilidad de un bloque.
 * Los límites temporales son preferencias, no recortes.
 */
function groupCost(text: string, durationMs: number): number {
  const lengthPenalty = ((text.length - TARGET_CHARACTERS) / 12) ** 2;

  const shortPenalty =
    (Math.max(0, TARGET_MIN_DURATION_MS - durationMs) / 1000) * 2;

  const longPenalty =
    (Math.max(0, durationMs - TARGET_MAX_DURATION_MS) / 1000) * 5;

  return 6 + lengthPenalty + shortPenalty + longPenalty;
}

/**
 * Agrupa palabras mediante programación dinámica.
 *
 * Selecciona la combinación de bloques con menor costo,
 * considerando puntuación, continuidad lingüística,
 * longitud, duración y separación temporal.
 */
export function segmentSubtitles(
  words: readonly TranscriptionWord[]
): SubtitleGroup[] {
  validateWords(words);

  const count = words.length;
  const costs = new Array<number>(count + 1).fill(Infinity);
  const nextIndexes = new Array<number>(count + 1).fill(-1);

  costs[count] = 0;

  for (let start = count - 1; start >= 0; start--) {
    let text = '';

    for (let end = start + 1; end <= count; end++) {
      const current = words[end - 1]!;
      const next = words[end];

      text = text ? `${text} ${current.text}` : current.text;

      // Una palabra individual extensa no debe perderse.
      if (text.length > MAX_CHARACTERS && end > start + 1) {
        break;
      }

      const durationMs = current.endMs - words[start]!.startMs;

      const cost =
        groupCost(text, durationMs) +
        (next ? boundaryCost(current, next) : 0) +
        costs[end]!;

      if (cost < costs[start]!) {
        costs[start] = cost;
        nextIndexes[start] = end;
      }

      // No mezcla oraciones independientes ni atraviesa
      // separaciones temporales extensas.
      if (
        isSentenceEnd(current.text) ||
        (next && next.startMs - current.endMs >= MAX_GAP_MS)
      ) {
        break;
      }
    }
  }

  const groups: SubtitleGroup[] = [];

  let start = 0;

  while (start < count) {
    const end = nextIndexes[start]!;

    if (end <= start || end > count) {
      throw new Error('Unable to reconstruct subtitle groups.');
    }

    const groupWords = words.slice(start, end);

    groups.push({
      text: groupWords.map((word) => word.text).join(' '),
      startMs: words[start]!.startMs,
      endMs: words[end - 1]!.endMs,
      startWordIndex: start,
      endWordIndexExclusive: end
    });

    start = end;
  }

  return groups;
}
