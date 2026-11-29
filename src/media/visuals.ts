// Thumbnails and audio waveforms for the media pool and timeline clips.
// Generated in the background per media item and shared through a small store.

import type { MediaSourceHandle } from './sources.ts';

export interface Thumb {
  /** Source time in seconds. */
  time: number;
  url: string;
}

export interface MediaVisuals {
  thumbs: Thumb[];
  /** Peak level per bucket, 0..1. */
  peaks?: Float32Array;
  peaksPerSec: number;
}

const THUMB_W = 192;
const PEAKS_PER_SEC = 100;

type Listener = () => void;

class VisualStore {
  private data = new Map<string, MediaVisuals>();
  private started = new Set<string>();
  private listeners = new Set<Listener>();
  version = 0;

  subscribe = (fn: Listener) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };
  getVersion = () => this.version;

  get(id: string): MediaVisuals | undefined {
    return this.data.get(id);
  }

  private emit(id: string, patch: Partial<MediaVisuals>): void {
    const cur = this.data.get(id) ?? { thumbs: [], peaksPerSec: PEAKS_PER_SEC };
    this.data.set(id, { ...cur, ...patch });
    this.version++;
    for (const l of this.listeners) l();
  }

  /** Start generating visuals for a media item (once). */
  request(handle: MediaSourceHandle): void {
    const id = handle.info.id;
    if (this.started.has(id)) return;
    this.started.add(id);
    const seconds = handle.info.durationSec ?? handle.info.durationFrames / 24;
    if (handle.info.hasAudio) void this.makePeaks(handle).catch(() => undefined);
    if (handle.info.hasVideo) void this.makeThumbs(handle, seconds).catch(() => undefined);
  }

  private async makeThumbs(handle: MediaSourceHandle, seconds: number): Promise<void> {
    // About one thumbnail per second, at most 120 per item.
    const step = Math.max(1, Math.ceil(seconds / 120));
    const times: number[] = [];
    for (let t = 0; t < seconds; t += step) times.push(t);
    const thumbs: Thumb[] = [];
    for (const time of times) {
      const img = await handle.getFrame(Math.min(time + 0.05, Math.max(0, seconds - 0.05)), true, 'thumbnails');
      if (!img) continue;
      const h = Math.round((THUMB_W * img.height) / img.width);
      const canvas = document.createElement('canvas');
      canvas.width = THUMB_W;
      canvas.height = h;
      canvas.getContext('2d')!.drawImage(img, 0, 0, THUMB_W, h);
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.75));
      if (!blob) continue;
      thumbs.push({ time, url: URL.createObjectURL(blob) });
      // Show the first one right away (media pool poster), then batches.
      if (thumbs.length === 1 || thumbs.length % 4 === 0) this.emit(handle.info.id, { thumbs: [...thumbs] });
    }
    this.emit(handle.info.id, { thumbs });
  }

  private async makePeaks(handle: MediaSourceHandle): Promise<void> {
    const buf = await handle.getAudio(new OfflineAudioContext(2, 1, 48000));
    if (!buf) return;
    const per = Math.max(1, Math.floor(buf.sampleRate / PEAKS_PER_SEC));
    const n = Math.ceil(buf.length / per);
    const peaks = new Float32Array(n);
    for (let ch = 0; ch < buf.numberOfChannels; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < n; i++) {
        let m = peaks[i];
        const end = Math.min(d.length, (i + 1) * per);
        for (let j = i * per; j < end; j++) {
          const v = d[j] < 0 ? -d[j] : d[j];
          if (v > m) m = v;
        }
        peaks[i] = m;
      }
    }
    this.emit(handle.info.id, { peaks, peaksPerSec: buf.sampleRate / per });
  }
}

export const visuals = new VisualStore();

/** The thumbnail nearest before `time` seconds. */
export function thumbAt(v: MediaVisuals | undefined, time: number): string | undefined {
  if (!v || v.thumbs.length === 0) return undefined;
  let best = v.thumbs[0];
  for (const t of v.thumbs) {
    if (t.time <= time + 0.01) best = t;
    else break;
  }
  return best.url;
}
