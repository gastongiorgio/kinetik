export interface MediaContentRange {
  start: number;
  end: number;
}

export function parseMediaContentRange(
  header: string,
  sizeBytes: number
): MediaContentRange | null {
  if (!Number.isSafeInteger(sizeBytes) || sizeBytes <= 0) {
    return null;
  }

  const match = /^bytes=(\d*)-(\d*)$/i.exec(header);

  if (!match || match[0] !== header) {
    return null;
  }

  const [, first, last] = match;

  if (first === '' && last === '') {
    return null;
  }

  if (first === '') {
    const suffixLength = Number(last);

    if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0) {
      return null;
    }

    return {
      start: Math.max(0, sizeBytes - suffixLength),
      end: sizeBytes - 1
    };
  }

  const start = Number(first);

  const requestedEnd = last === '' ? sizeBytes - 1 : Number(last);

  if (
    !Number.isSafeInteger(start) ||
    !Number.isSafeInteger(requestedEnd) ||
    start < 0 ||
    start >= sizeBytes ||
    requestedEnd < start
  ) {
    return null;
  }

  return {
    start,
    end: Math.min(requestedEnd, sizeBytes - 1)
  };
}
