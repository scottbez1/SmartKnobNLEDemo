// Preview playback engine: playhead, transport, rendering and live audio.

import { totalFrames } from '../core/timeline.ts';
import type { Project } from '../core/types.ts';
import { scheduleAudio, type Scheduled } from './audio.ts';
import { renderFrame, type MediaRegistry } from './render.ts';

export interface PlayerState {
  frame: number;
  playing: boolean;
  /** Current playback speed. 1 = normal; negative = reverse; 0 = stopped. */
  speed: number;
}

/** Interval for variable-speed (shuttle) playback, per spec. */
const SHUTTLE_TICK_MS = 20;

export class Player {
  readonly media: MediaRegistry = new Map();
  private buffers = new Map<string, AudioBuffer>();
  private loadingAudio = new Set<string>();
  private project: Project;
  private canvas: HTMLCanvasElement | null = null;
  private listeners = new Set<() => void>();
  private state: PlayerState = { frame: 0, playing: false, speed: 0 };

  private audioCtx: AudioContext | null = null;
  /** Everything plays into this; the analysers feed the level meters. */
  private master: GainNode | null = null;
  private analysers: AnalyserNode[] = [];
  private meterBuf = new Float32Array(1024);
  private scheduled: Scheduled | null = null;
  private clockStart = 0; // clock time when playback (re)started
  /** Which clock playback follows. Fixed per play so the time base never jumps. */
  private clockSource: 'audio' | 'perf' = 'perf';
  private frameStart = 0;
  private raf = 0;
  private shuttle: ReturnType<typeof setInterval> | null = null;

  private rendering = false;
  private renderQueued = false;
  private renderExactQueued = false;

  constructor(project: Project) {
    this.project = project;
  }

  // -- subscription (for React's useSyncExternalStore) ----------------------

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  getState = (): PlayerState => this.state;

  private set(patch: Partial<PlayerState>): void {
    this.state = { ...this.state, ...patch };
    for (const l of this.listeners) l();
  }

  // -- wiring --------------------------------------------------------------

  attachCanvas(c: HTMLCanvasElement | null): void {
    this.canvas = c;
    if (c) this.requestRender(true);
  }

  setProject(p: Project): void {
    if (p === this.project) return;
    this.project = p;
    if (this.canvas) {
      if (this.canvas.width !== p.width || this.canvas.height !== p.height) {
        this.canvas.width = p.width;
        this.canvas.height = p.height;
      }
    }
    for (const id of Object.keys(p.media)) this.ensureAudio(id);
    if (this.state.playing && this.state.speed === 1) this.restartAudio();
    const end = totalFrames(p);
    if (this.state.frame > end) this.seek(end);
    else this.requestRender(!this.state.playing);
  }

  private ensureAudio(id: string): void {
    if (this.buffers.has(id) || this.loadingAudio.has(id)) return;
    const src = this.media.get(id);
    if (!src || !src.info.hasAudio) return;
    this.loadingAudio.add(id);
    // Decode with a throwaway context if playback has not created one yet.
    const ctx = this.audioCtx ?? new OfflineAudioContext(2, 1, 48000);
    src
      .getAudio(ctx)
      .then((buf) => {
        if (buf) this.buffers.set(id, buf);
        if (this.state.playing && this.state.speed === 1) this.restartAudio();
      })
      .catch((e) => console.warn('Audio decode failed', id, e))
      .finally(() => this.loadingAudio.delete(id));
  }

  /** Call after adding a decoder for `id` to `media`. */
  mediaReady(id: string): void {
    this.ensureAudio(id);
    this.requestRender(!this.state.playing);
  }

  private focusBypass: string | null = null;
  /** Show this focus clip unzoomed while paused (to choose its area). */
  setFocusBypass(id: string | null): void {
    if (id === this.focusBypass) return;
    this.focusBypass = id;
    this.requestRender(true);
  }

  /** Decoded audio for export. */
  get audioBuffers(): Map<string, AudioBuffer> {
    return this.buffers;
  }

  // -- transport -----------------------------------------------------------

  get frame(): number {
    return Math.round(this.state.frame);
  }

  /**
   * Hold the player still (during export): no playback, seeking or preview
   * rendering, so a SmartKnob turn can't compete with the export's decoding.
   */
  setHeld(held: boolean): void {
    if (held === this.held) return;
    if (held) this.pause();
    this.held = held;
    if (!held) this.requestRender(true);
  }
  private held = false;

  seek(frame: number): void {
    if (this.held) return;
    const end = totalFrames(this.project) - 1;
    const f = Math.max(0, Math.min(end, frame));
    if (this.state.playing && this.state.speed === 1) {
      this.frameStart = f;
      this.clockStart = this.clock();
      this.restartAudio();
    }
    this.set({ frame: f });
    this.requestRender(!this.state.playing);
  }

  toggle(): void {
    if (this.state.playing) this.pause();
    else this.play();
  }

  play(): void {
    if (this.held) return;
    this.stopShuttle();
    this.ensureAudioCtx();
    let from = this.frame;
    if (from >= totalFrames(this.project) - 1) from = 0;
    this.frameStart = from;
    this.clockSource = this.audioCtx?.state === 'running' ? 'audio' : 'perf';
    this.clockStart = this.clock();
    this.set({ playing: true, speed: 1, frame: from });
    this.restartAudio();
    cancelAnimationFrame(this.raf);
    const tick = () => {
      if (!this.state.playing || this.state.speed !== 1) return;
      const f = Math.max(0, this.frameStart + (this.clock() - this.clockStart) * this.project.fps);
      const end = totalFrames(this.project) - 1;
      if (f >= end) {
        this.set({ frame: end });
        this.pause();
        return;
      }
      this.set({ frame: f });
      this.requestRender(false);
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  pause(): void {
    cancelAnimationFrame(this.raf);
    this.stopShuttle();
    this.scheduled?.stop();
    this.scheduled = null;
    this.set({ playing: false, speed: 0, frame: Math.round(this.state.frame) });
    this.requestRender(true);
  }

  /**
   * Variable-speed playback (SmartKnob Speed mode). The playhead advances on
   * a fixed tick; reverse plays by stepping back and seeking. Audio is muted.
   */
  setShuttle(speed: number): void {
    if (this.held) return;
    if (speed === 0) {
      if (this.state.playing) this.pause();
      return;
    }
    if (this.state.playing && this.state.speed === 1) {
      cancelAnimationFrame(this.raf);
      this.scheduled?.stop();
      this.scheduled = null;
    }
    this.set({ playing: true, speed });
    if (this.shuttle) return;
    this.shuttle = setInterval(() => {
      const end = totalFrames(this.project) - 1;
      const f = this.state.frame + this.state.speed * this.project.fps * (SHUTTLE_TICK_MS / 1000);
      if (f <= 0 || f >= end) {
        this.set({ frame: Math.max(0, Math.min(end, f)) });
        this.pause();
        return;
      }
      this.set({ frame: f });
      this.requestRender(false);
    }, SHUTTLE_TICK_MS);
  }

  /** Stop and move exactly one frame (or `n` frames). */
  step(n: number): void {
    if (this.state.playing) this.pause();
    this.seek(Math.round(this.state.frame) + n);
  }

  /** J/L keys: each press plays faster in that direction (1×, 2×, 4×, 8×). */
  jog(dir: 1 | -1): void {
    const s = this.state.playing ? this.state.speed : 0;
    const next = dir > 0 ? (s >= 1 ? Math.min(s * 2, 8) : 1) : s <= -1 ? Math.max(s * 2, -8) : -1;
    if (next === 1) this.play();
    else this.setShuttle(next);
  }

  /** Current peak level per channel (0..1), for meters. */
  levels(): [number, number] {
    if (!this.audioCtx || !this.state.playing || this.state.speed !== 1) return [0, 0];
    const out: [number, number] = [0, 0];
    this.analysers.forEach((a, i) => {
      a.getFloatTimeDomainData(this.meterBuf);
      let m = 0;
      for (const v of this.meterBuf) m = Math.max(m, Math.abs(v));
      out[i] = m;
    });
    return out;
  }

  private stopShuttle(): void {
    if (this.shuttle) clearInterval(this.shuttle);
    this.shuttle = null;
  }

  private ensureAudioCtx(): void {
    if (!this.audioCtx) {
      try {
        const ctx = new AudioContext({ latencyHint: 'interactive' });
        const master = ctx.createGain();
        master.channelCount = 2;
        master.channelCountMode = 'explicit';
        master.connect(ctx.destination);
        const split = ctx.createChannelSplitter(2);
        master.connect(split);
        this.analysers = [0, 1].map((ch) => {
          const a = ctx.createAnalyser();
          a.fftSize = 1024;
          split.connect(a, ch);
          return a;
        });
        this.audioCtx = ctx;
        this.master = master;
      } catch {
        this.audioCtx = null;
      }
    }
    const ctx = this.audioCtx;
    if (ctx && ctx.state !== 'running') {
      // Resuming is async (notably on iOS). Once audio runs, move playback onto
      // the audio clock from wherever the playhead is now.
      ctx
        .resume()
        .then(() => {
          if (!this.state.playing || this.state.speed !== 1 || this.clockSource === 'audio') return;
          this.frameStart = this.state.frame;
          this.clockSource = 'audio';
          this.clockStart = ctx.currentTime;
          this.restartAudio();
        })
        .catch(() => undefined);
    }
  }

  private clock(): number {
    return this.clockSource === 'audio' && this.audioCtx ? this.audioCtx.currentTime : performance.now() / 1000;
  }

  private restartAudio(): void {
    this.scheduled?.stop();
    this.scheduled = null;
    const ctx = this.audioCtx;
    if (!ctx || ctx.state !== 'running' || this.clockSource !== 'audio') return;
    const nowFrame = Math.max(0, this.frameStart + (this.clock() - this.clockStart) * this.project.fps);
    const lead = 0.03;
    // Re-anchor the clock so video follows the audio schedule exactly.
    this.frameStart = nowFrame;
    this.clockStart = ctx.currentTime + lead;
    this.scheduled = scheduleAudio(ctx, this.project, this.media, this.buffers, nowFrame, this.clockStart, this.master ?? undefined);
  }

  // -- rendering -----------------------------------------------------------

  /** Coalesce renders; `exact` asks for a frame-accurate decode. */
  requestRender(exact: boolean): void {
    if (this.held) return;
    this.renderExactQueued ||= exact;
    if (this.rendering) {
      this.renderQueued = true;
      return;
    }
    void this.doRender();
  }

  private async doRender(): Promise<void> {
    const c = this.canvas;
    if (!c) return;
    this.rendering = true;
    const exact = this.renderExactQueued;
    this.renderQueued = false;
    this.renderExactQueued = false;
    try {
      if (c.width !== this.project.width) c.width = this.project.width;
      if (c.height !== this.project.height) c.height = this.project.height;
      const ctx = c.getContext('2d');
      const frame = Math.round(this.state.frame);
      // While paused, a focus clip being edited shows the whole frame.
      const bypass = this.state.playing ? undefined : (this.focusBypass ?? undefined);
      if (ctx) await renderFrame(ctx, this.project, frame, this.media, exact, bypass);
      // Which frame the canvas shows (tests wait on this before reading pixels).
      c.dataset.renderedFrame = String(frame);
    } catch (e) {
      console.warn('Render failed', e);
    } finally {
      this.rendering = false;
      if (this.renderQueued || this.renderExactQueued) void this.doRender();
    }
  }

  dispose(): void {
    this.pause();
    for (const m of this.media.values()) m.dispose();
    void this.audioCtx?.close();
  }
}
