// Media sources: decode frames and audio for timeline media.
//
// Two kinds share one interface:
// - FileMedia: a user-imported file, decoded with Mediabunny (WebCodecs).
// - SyntheticMedia: procedurally generated demo footage and tones, so the
//   demo works on any device without shipping media files.

import {
  ALL_FORMATS,
  AudioBufferSink,
  BlobSource,
  CanvasSink,
  Input,
  type InputVideoTrack,
  type WrappedCanvas,
} from 'mediabunny';
import type { MediaInfo, SyntheticPreset } from '../core/types.ts';

export type Drawable = CanvasImageSource & { width: number; height: number };

export interface MediaSourceHandle {
  info: MediaInfo;
  /** Frame for a source time in seconds. `exact` waits for an exact decode. */
  getFrame(timeSec: number, exact: boolean): Promise<Drawable | null>;
  /** Whole decoded audio track, or null if none. */
  getAudio(ctx: BaseAudioContext): Promise<AudioBuffer | null>;
  dispose(): void;
}

// ---------------------------------------------------------------------------
// File media

export async function probeFile(file: Blob, id: string, name: string, fps: number): Promise<MediaInfo> {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  try {
    const video = await input.getPrimaryVideoTrack();
    const audio = await input.getPrimaryAudioTrack();
    const duration = await input.computeDuration();
    return {
      id,
      name,
      mimeType: file.type || (await input.getMimeType()),
      durationFrames: Math.max(1, Math.floor(duration * fps)),
      hasVideo: !!video && (await video.canDecode()),
      hasAudio: !!audio && (await audio.canDecode()),
      width: video?.squarePixelWidth,
      height: video?.squarePixelHeight,
      source: { type: 'file' },
    };
  } finally {
    input.dispose();
  }
}

export class FileMedia implements MediaSourceHandle {
  info: MediaInfo;
  private input: Input;
  private videoTrack: Promise<InputVideoTrack | null>;
  private sink: Promise<CanvasSink | null>;
  private audio: Promise<AudioBuffer | null> | null = null;
  // Sequential playback iterator, restarted on seeks.
  private iter: AsyncGenerator<WrappedCanvas, void, unknown> | null = null;
  private iterStart = 0;
  private current: WrappedCanvas | null = null;
  private next: WrappedCanvas | null = null;
  private busy: Promise<unknown> = Promise.resolve();

  constructor(info: MediaInfo, file: Blob) {
    this.info = info;
    this.input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
    this.videoTrack = info.hasVideo ? this.input.getPrimaryVideoTrack() : Promise.resolve(null);
    this.sink = this.videoTrack.then((t) =>
      t ? new CanvasSink(t, { poolSize: 4, width: Math.min(1280, t.squarePixelWidth) }) : null,
    );
  }

  getFrame(timeSec: number, exact: boolean): Promise<Drawable | null> {
    // Serialize decoder access.
    const run = this.busy.then(() => this.frameInner(timeSec, exact));
    this.busy = run.catch(() => undefined);
    return run;
  }

  private async frameInner(t: number, exact: boolean): Promise<Drawable | null> {
    const sink = await this.sink;
    if (!sink) return null;
    if (exact) {
      this.resetIter();
      const w = await sink.getCanvas(t);
      return (w?.canvas as Drawable) ?? null;
    }
    // Playback path: walk forward with an iterator; restart on backwards or big jumps.
    const cur = this.current;
    if (!this.iter || t < this.iterStart || (cur && t < cur.timestamp) || (cur && t - cur.timestamp > 1.0)) {
      this.resetIter();
      this.iter = sink.canvases(t);
      this.iterStart = t;
      const first = await this.iter.next();
      this.current = first.done ? null : first.value;
    }
    while (this.current) {
      if (!this.next) {
        const n = await this.iter!.next();
        if (n.done) break;
        this.next = n.value;
      }
      if (this.next.timestamp <= t) {
        this.current = this.next;
        this.next = null;
      } else break;
    }
    return (this.current?.canvas as Drawable) ?? null;
  }

  private resetIter(): void {
    void this.iter?.return();
    this.iter = null;
    this.current = null;
    this.next = null;
  }

  getAudio(ctx: BaseAudioContext): Promise<AudioBuffer | null> {
    if (!this.info.hasAudio) return Promise.resolve(null);
    this.audio ??= (async () => {
      const track = await this.input.getPrimaryAudioTrack();
      if (!track) return null;
      const sink = new AudioBufferSink(track);
      const parts: { buffer: AudioBuffer; timestamp: number }[] = [];
      for await (const w of sink.buffers()) parts.push({ buffer: w.buffer, timestamp: w.timestamp });
      if (parts.length === 0) return null;
      const rate = parts[0].buffer.sampleRate;
      const channels = Math.max(...parts.map((p) => p.buffer.numberOfChannels));
      const end = Math.max(...parts.map((p) => p.timestamp + p.buffer.duration));
      const out = ctx.createBuffer(channels, Math.ceil(end * rate), rate);
      for (const p of parts) {
        const offset = Math.max(0, Math.round(p.timestamp * rate));
        for (let ch = 0; ch < channels; ch++) {
          const src = p.buffer.getChannelData(Math.min(ch, p.buffer.numberOfChannels - 1));
          out.copyToChannel(src.subarray(0, Math.max(0, out.length - offset)), ch, offset);
        }
      }
      return out;
    })();
    return this.audio;
  }

  dispose(): void {
    this.resetIter();
    this.input.dispose();
  }
}

// ---------------------------------------------------------------------------
// Synthetic demo media


const W = 640;
const H = 360;

export class SyntheticMedia implements MediaSourceHandle {
  info: MediaInfo;
  private preset: SyntheticPreset;
  // Small pool so two layers from the same source in one frame don't clash.
  private pool: (OffscreenCanvas | HTMLCanvasElement)[];
  private poolIdx = 0;
  private audio: AudioBuffer | null = null;
  private fps: number;

  constructor(info: MediaInfo, preset: SyntheticPreset, fps: number) {
    this.info = info;
    this.preset = preset;
    this.fps = fps;
    this.pool = Array.from({ length: 3 }, () =>
      typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(W, H) : makeCanvas(W, H),
    );
  }

  async getFrame(t: number): Promise<Drawable | null> {
    if (!this.info.hasVideo) return null;
    const canvas = this.pool[this.poolIdx++ % this.pool.length];
    const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
    drawSynthetic(ctx, this.preset, t, Math.round(t * this.fps));
    return canvas as Drawable;
  }

  async getAudio(ctx: BaseAudioContext): Promise<AudioBuffer | null> {
    if (!this.info.hasAudio) return null;
    if (this.audio && this.audio.sampleRate === ctx.sampleRate) return this.audio;
    const rate = ctx.sampleRate;
    const seconds = this.info.durationFrames / this.fps;
    const buf = ctx.createBuffer(2, Math.ceil(seconds * rate), rate);
    const l = buf.getChannelData(0);
    const r = buf.getChannelData(1);
    const p = this.preset;
    for (let i = 0; i < l.length; i++) {
      const t = i / rate;
      let s = 0;
      if (p.melody) {
        const beat = 0.5;
        const n = Math.floor(t / beat);
        const f = p.melody[n % p.melody.length];
        const local = t - n * beat;
        const env = Math.min(1, local * 40) * Math.exp(-local * 5);
        s = 0.22 * env * (Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(4 * Math.PI * f * t));
        // soft kick on every other beat
        if (n % 2 === 0) s += 0.25 * Math.exp(-local * 18) * Math.sin(2 * Math.PI * (60 + 80 * Math.exp(-local * 30)) * local);
      } else if (p.toneHz) {
        // Gentle pulsing tone with a click each second, handy for checking sync.
        const pulse = 0.5 + 0.5 * Math.sin(2 * Math.PI * 0.5 * t);
        s = 0.06 * pulse * Math.sin(2 * Math.PI * p.toneHz * t);
        const sec = t - Math.floor(t);
        if (sec < 0.02) s += 0.2 * Math.sin(2 * Math.PI * 1500 * t) * (1 - sec / 0.02);
      }
      l[i] = s;
      r[i] = s;
    }
    this.audio = buf;
    return buf;
  }

  dispose(): void {}
}

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function drawSynthetic(ctx: CanvasRenderingContext2D, p: SyntheticPreset, t: number, frame: number): void {
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, `hsl(${p.hue} 70% 32%)`);
  g.addColorStop(1, `hsl(${(p.hue + 40) % 360} 75% 18%)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  switch (p.pattern) {
    case 'bars': {
      const n = 7;
      for (let i = 0; i < n; i++) {
        ctx.fillStyle = `hsl(${(p.hue + i * 51) % 360} 80% 60% / 0.85)`;
        const x = ((i * W) / n + t * 60) % W;
        ctx.fillRect(x, H * 0.18, W / n - 6, H * 0.5);
      }
      break;
    }
    case 'orbit': {
      for (let i = 0; i < 5; i++) {
        const a = t * (0.8 + i * 0.25) + i;
        const rad = 40 + i * 22;
        ctx.beginPath();
        ctx.fillStyle = `hsl(${(p.hue + 180 + i * 20) % 360} 90% 65%)`;
        ctx.arc(W / 2 + Math.cos(a) * rad * 1.6, H / 2 + Math.sin(a) * rad * 0.8, 14 - i, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'waves': {
      ctx.lineWidth = 4;
      for (let k = 0; k < 4; k++) {
        ctx.beginPath();
        ctx.strokeStyle = `hsl(${(p.hue + 160 + k * 25) % 360} 85% 70% / 0.8)`;
        for (let x = 0; x <= W; x += 8) {
          const y = H / 2 + Math.sin(x / 50 + t * 2 + k) * (30 + k * 12);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      break;
    }
    case 'grid': {
      const s = 40;
      const off = (t * 40) % s;
      ctx.strokeStyle = `hsl(${(p.hue + 200) % 360} 60% 70% / 0.45)`;
      ctx.lineWidth = 2;
      for (let x = -s + off; x < W; x += s) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = -s + off; y < H; y += s) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }
      break;
    }
  }
  ctx.restore();

  // Label and a burned-in source timecode, so trims and slips are visible.
  ctx.fillStyle = 'rgb(255 255 255 / 0.92)';
  ctx.font = '600 44px system-ui, sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillText(p.label, 28, 24);
  ctx.font = '500 26px ui-monospace, monospace';
  ctx.fillStyle = 'rgb(0 0 0 / 0.55)';
  ctx.fillRect(20, H - 64, 210, 42);
  ctx.fillStyle = '#fff';
  ctx.fillText(`SRC ${String(frame).padStart(5, '0')}`, 32, H - 56);
}
