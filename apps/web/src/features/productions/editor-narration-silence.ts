import { getMediaAssetContentUrl } from '@/lib/api/resources';

export type QuietRange = { startMs: number; endMs: number };

// Require sustained low peaks on every channel. A zero crossing is not a pause.
export function findQuietRanges(
  audio: Pick<
    AudioBuffer,
    'numberOfChannels' | 'sampleRate' | 'getChannelData' | 'length'
  >
): QuietRange[] {
  const channels = Array.from({ length: audio.numberOfChannels }, (_, i) =>
    audio.getChannelData(i)
  );
  const ranges: QuietRange[] = [];
  const threshold = 10 ** (-38 / 20);
  let startMs = 0;
  for (let ms = 0; ; ms += 10) {
    const from = Math.round((ms * audio.sampleRate) / 1000);
    const to = Math.round(((ms + 10) * audio.sampleRate) / 1000);
    const done = to > audio.length;
    const loud =
      done ||
      channels.some((channel) => {
        for (let i = from; i < to; i++)
          if (!(Math.abs(channel[i]!) < threshold)) return true;
        return false;
      });
    if (loud) {
      if (ms - startMs >= 150) ranges.push({ startMs, endMs: ms });
      startMs = ms + 10;
    }
    if (done) break;
  }
  return ranges;
}

export async function readQuietRanges(
  assetId: string,
  durationMs: number,
  signal: AbortSignal
) {
  // Bound memory for long imports. No analysis means no automatic internal cuts.
  if (typeof OfflineAudioContext === 'undefined' || durationMs > 300000)
    return [];
  try {
    const response = await fetch(getMediaAssetContentUrl(assetId), { signal });
    if (
      !response.ok ||
      Number(response.headers.get('content-length')) > 64000000
    )
      return [];
    const bytes = await response.arrayBuffer();
    if (signal.aborted || bytes.byteLength > 64000000) return [];
    const audio = await new OfflineAudioContext(1, 1, 24000).decodeAudioData(
      bytes
    );
    if (signal.aborted || Math.abs(audio.duration * 1000 - durationMs) > 50)
      return [];
    return findQuietRanges(audio);
  } catch {
    return [];
  }
}
