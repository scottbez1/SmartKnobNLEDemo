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
  EncodedPacketSink,
  Input,
  type InputVideoTrack,
  type WrappedCanvas,
} from 'mediabunny';
import type { MediaInfo, SyntheticPreset } from '../core/types.ts';

export type Drawable = CanvasImageSource & { width: number; height: number };

export interface MediaSourceHandle {
  info: MediaInfo;
  /**
   * Frame for a source time in seconds. `exact` waits for an exact decode.
   * `laneKey` separates independent playheads into the same media (one per clip).
   */
  getFrame(timeSec: number, exact: boolean, laneKey?: string): Promise<Drawable | null>;
  /** Whole decoded audio track, or null if none. */
  getAudio(ctx: BaseAudioContext): Promise<AudioBuffer | null>;
  /**
   * An independent handle on the same media, with its own decoders. Export
   * uses one so the live preview can't seek its decoders or reuse its frames.
   */
  fork(): MediaSourceHandle;
  dispose(): void;
}

// ---------------------------------------------------------------------------
// File media

const CODEC_NAMES: Record<string, string> = {
  avc: 'H.264',
  hevc: 'HEVC (H.265)',
  vp8: 'VP8',
  vp9: 'VP9',
  av1: 'AV1',
  prores: 'ProRes',
};

export async function probeFile(file: Blob, id: string, name: string, fps: number): Promise<MediaInfo> {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  try {
    const video = await input.getPrimaryVideoTrack();
    const audio = await input.getPrimaryAudioTrack();
    const duration = await input.computeDuration();
    // Don't quietly import a video file as audio only: say why its picture can't be used.
    if (video && !(await video.canDecode())) {
      const codec = video.codec ? (CODEC_NAMES[video.codec] ?? video.codec.toUpperCase()) : 'its';
      throw new Error(`this browser can't decode ${codec} video. Convert it to H.264 (MP4) and import it again.`);
    }
    return {
      id,
      name,
      mimeType: file.type || (await input.getMimeType()),
      durationFrames: Math.max(1, Math.floor(duration * fps)),
      durationSec: duration,
      hasVideo: !!video,
      hasAudio: !!audio && (await audio.canDecode()),
      width: video?.squarePixelWidth,
      height: video?.squarePixelHeight,
      source: { type: 'file' },
    };
  } finally {
    input.dispose();
  }
}

/** One sequential decoder. Each timeline clip gets its own, so two clips from the same file don't fight. */
interface Lane {
  sink: CanvasSink;
  iter: AsyncGenerator<WrappedCanvas, void, unknown> | null;
  current: WrappedCanvas | null;
  next: WrappedCanvas | null;
  busy: Promise<unknown>;
  lastUsed: number;
  /** Frames decoded so far; the stall check watches this. */
  decoded: number;
}

const MAX_LANES = 4;
/**
 * A decoder that produces no frame for this long is treated as stalled.
 * A slow request that keeps decoding is not: reaching a frame far from a
 * keyframe can mean decoding thousands of frames (screen recordings often
 * have a single keyframe at the start).
 */
const STALL_TIMEOUT_MS = 2500;
/** Jumping further ahead than this looks for a keyframe to start from. */
const SEEK_AHEAD_SEC = 2;

export class FileMedia implements MediaSourceHandle {
  info: MediaInfo;
  private input: Input;
  private videoTrack: Promise<InputVideoTrack | null>;
  private lanes = new Map<string, Lane>();
  private packets: Promise<EncodedPacketSink | null> | null = null;
  private audio: Promise<AudioBuffer | null> | null = null;
  private file: Blob;

  constructor(info: MediaInfo, file: Blob) {
    this.info = info;
    this.file = file;
    this.input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
    this.videoTrack = info.hasVideo ? this.input.getPrimaryVideoTrack() : Promise.resolve(null);
  }

  private async lane(key: string): Promise<Lane | null> {
    let lane = this.lanes.get(key);
    if (!lane) {
      const track = await this.videoTrack;
      if (!track) return null;
      lane = this.lanes.get(key); // may have been created while awaiting
      if (!lane) {
        lane = {
          sink: new CanvasSink(track, { poolSize: 3, width: Math.min(1920, track.squarePixelWidth) }),
          iter: null,
          current: null,
          next: null,
          busy: Promise.resolve(),
          lastUsed: 0,
          decoded: 0,
        };
        this.lanes.set(key, lane);
        this.evictLanes();
      }
    }
    lane.lastUsed = performance.now();
    return lane;
  }

  private evictLanes(): void {
    while (this.lanes.size > MAX_LANES) {
      let oldest: string | null = null;
      for (const [k, l] of this.lanes) if (!oldest || l.lastUsed < this.lanes.get(oldest)!.lastUsed) oldest = k;
      const l = this.lanes.get(oldest!)!;
      void l.iter?.return();
      this.lanes.delete(oldest!);
    }
  }

  /**
   * Frame at `t` seconds: the last decoded frame with timestamp <= t.
   * Walking forward reuses one decoder; seeking backwards or far ahead restarts it.
   */
  async getFrame(t: number, _exact: boolean, laneKey = 'default'): Promise<Drawable | null> {
    const lane = await this.lane(laneKey);
    if (!lane) return null;
    const run = lane.busy.then(() => this.step(lane, t));
    lane.busy = run.catch(() => undefined);
    // Safety net: if the decoder stops making progress, drop it (the next
    // request starts a fresh one) instead of freezing the preview.
    let timer: ReturnType<typeof setInterval> | undefined;
    const timeout = new Promise<null>((resolve) => {
      let seen = -1;
      timer = setInterval(() => {
        if (lane.decoded !== seen) {
          seen = lane.decoded;
          return;
        }
        if (this.lanes.get(laneKey) === lane) {
          this.lanes.delete(laneKey);
          void lane.iter?.return(undefined).catch(() => undefined);
        }
        console.warn(`Video decode stalled for ${this.info.name}; restarting its decoder`);
        resolve(null);
      }, STALL_TIMEOUT_MS);
    });
    return Promise.race([run, timeout]).finally(() => clearInterval(timer));
  }

  private async step(lane: Lane, t: number): Promise<Drawable | null> {
    const cur = lane.current;
    let restart = !lane.iter || !cur || t < cur.timestamp;
    if (!restart && t - cur!.timestamp > SEEK_AHEAD_SEC) {
      // Far ahead: start over only if a keyframe past the current frame lets
      // us skip decoding. Otherwise (long-GOP files, or gaps in variable
      // frame rate footage) decoding onward from here is the quickest way.
      this.packets ??= this.videoTrack.then((tr) => (tr ? new EncodedPacketSink(tr) : null));
      const key = await (await this.packets)?.getKeyPacket(t, { metadataOnly: true });
      restart = !!key && key.timestamp > cur!.timestamp + 1e-6;
    }
    if (restart) {
      // Let the old decoder finish closing first; starting a new one while it
      // still holds the sink's canvases can stall.
      const old = lane.iter;
      lane.iter = null;
      if (old) await old.return(undefined).catch(() => undefined);
      lane.iter = lane.sink.canvases(t);
      lane.next = null;
      const first = await lane.iter.next();
      lane.decoded++;
      lane.current = first.done ? null : first.value;
    }
    while (lane.current) {
      if (!lane.next) {
        const n = await lane.iter!.next();
        lane.decoded++;
        if (n.done) break;
        lane.next = n.value;
      }
      if (lane.next.timestamp <= t + 1e-6) {
        lane.current = lane.next;
        lane.next = null;
      } else break;
    }
    return (lane.current?.canvas as Drawable) ?? null;
  }

  getAudio(ctx: BaseAudioContext): Promise<AudioBuffer | null> {
    if (!this.info.hasAudio) return Promise.resolve(null);
    this.audio ??= (async () => {
      // The browser's own decoder works everywhere, including iOS versions
      // without WebCodecs audio. Fall back to WebCodecs for formats it rejects.
      try {
        return await ctx.decodeAudioData(await this.file.arrayBuffer());
      } catch {
        /* fall through */
      }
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

  fork(): FileMedia {
    return new FileMedia(this.info, this.file);
  }

  dispose(): void {
    for (const l of this.lanes.values()) void l.iter?.return();
    this.lanes.clear();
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

  fork(): SyntheticMedia {
    return new SyntheticMedia(this.info, this.preset, this.fps);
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
    const seconds = this.info.durationSec ?? this.info.durationFrames / this.fps;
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
