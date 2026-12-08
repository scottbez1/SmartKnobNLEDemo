// Maps SmartKnob input to editor actions, and editor state to knob configs.
// Implements exactly the reference demo's three modes (see docs/SPEC.md).

import type { SmartKnobConfig, SmartKnobState } from './client.ts';
import {
  MODE_TEXT,
  detentFrame,
  frameDetentDegrees,
  frameToScrollPosition,
  modeFromText,
  nearestDetents,
  nextMode,
  scrollMaxPosition,
  scrollPositionToFrame,
  knobForSpeed,
  speedBounds,
  speedFromKnob,
  type KnobMode,
} from './modes.ts';

export interface KnobContext {
  totalFrames: number;
  /** Current playhead (may be fractional during playback). */
  playhead: number;
  /** Timeline zoom in px per frame. */
  zoom: number;
  /** Edit points (clip edges on all tracks, plus timeline start and end). */
  editFrames: number[];
  /** True while the editor is playing (on its own, or shuttled by the knob). */
  playing: boolean;
  /** Playback speed while playing (1 = normal, negative = reverse). */
  speed: number;
}

export interface KnobActions {
  seek(frame: number): void;
  /** Variable-speed playback; 0 stops. */
  shuttle(speed: number): void;
}

const deg = (d: number) => (d * Math.PI) / 180;
const hue = (d: number) => Math.round((d * 255) / 360);

export class KnobController {
  mode: KnobMode = 'scroll';
  speed = 0;
  private positionNonce = Math.floor(Math.random() * 256);
  private lastSent = '';
  private config: SmartKnobConfig | null = null;
  private pressNonce: number | undefined;
  private lastInput: string | null = null;
  /** The frame the knob last put the playhead on; used to spot outside seeks. */
  private knobFrame: number | null = null;
  private zoom = 0;
  private totalFrames = 0;
  private send: (c: SmartKnobConfig) => void;
  private actions: KnobActions;

  constructor(send: (c: SmartKnobConfig) => void, actions: KnobActions) {
    this.send = send;
    this.actions = actions;
  }

  /** Call once the port is open. */
  start(ctx: KnobContext): void {
    this.pressNonce = undefined;
    this.lastSent = '';
    this.setMode('scroll', ctx);
  }

  setMode(mode: KnobMode, ctx: KnobContext): void {
    this.mode = mode;
    this.lastInput = null;
    if (this.speed !== 0) {
      this.speed = 0;
      this.actions.shuttle(0);
    }
    this.positionNonce = (this.positionNonce + 1) % 256;
    this.config = this.buildConfig(ctx, true);
    this.knobFrame = Math.round(ctx.playhead);
    this.flush();
  }

  /** Handle a state message from the knob. */
  onState(state: SmartKnobState, ctx: KnobContext): void {
    // Press cycles modes. The first nonce seen after connecting is only a baseline.
    const press = state.pressNonce ?? 0;
    if (this.pressNonce === undefined) this.pressNonce = press;
    else if (press !== this.pressNonce) {
      this.pressNonce = press;
      this.setMode(nextMode(this.mode), ctx);
      return;
    }

    // Ignore states from a previous mode's config.
    if (modeFromText(state.config?.text ?? '') !== this.mode) return;

    const pos = state.currentPosition ?? 0;
    const sub = state.subPositionUnit ?? 0;
    // States repeat every few seconds; only act when the knob actually moved.
    const key = `${pos}:${sub.toFixed(3)}`;
    const moved = key !== this.lastInput;
    this.lastInput = key;

    switch (this.mode) {
      case 'scroll': {
        if (moved) {
          const raw = Math.trunc(scrollPositionToFrame(pos, sub, ctx.zoom));
          const detent = detentFrame(pos, this.detentFrames(ctx), ctx.zoom);
          const frame = detent ?? clamp(raw, 0, ctx.totalFrames - 1);
          this.knobFrame = frame;
          this.actions.seek(frame);
        }
        // Keep the 5 nearest edit points loaded as magnetic detents.
        this.config = { ...this.config!, detentPositions: nearestDetents(this.detentFrames(ctx), pos, ctx.zoom) };
        this.flush();
        break;
      }
      case 'frames': {
        if (moved) {
          const frame = clamp(pos, 0, ctx.totalFrames - 1);
          this.knobFrame = frame;
          this.actions.seek(frame);
        }
        break;
      }
      case 'speed': {
        const speed = speedFromKnob(pos, sub);
        if (speed !== this.speed) {
          this.speed = speed;
          this.actions.shuttle(speed);
        }
        break;
      }
    }
  }

  /**
   * Call when the editor changes (zoom, edits, playhead moved by the UI).
   * Re-sends config only when something the knob cares about changed.
   */
  update(ctx: KnobContext): void {
    if (!this.config) return;
    // Playback started, stopped or changed speed in the editor rather than
    // from the knob: switch to Speed mode, with the knob where that speed is.
    const editorSpeed = ctx.playing ? ctx.speed : 0;
    if (editorSpeed !== this.speed && (this.mode === 'speed' || editorSpeed !== 0)) {
      this.mode = 'speed';
      this.lastInput = null;
      this.speed = editorSpeed;
      this.positionNonce = (this.positionNonce + 1) % 256;
      this.config = this.buildConfig(ctx, true);
      this.knobFrame = Math.round(ctx.playhead);
      this.flush();
      return;
    }
    const zoomChanged = ctx.zoom !== this.zoom;
    const lengthChanged = ctx.totalFrames !== this.totalFrames;
    const outsideSeek =
      this.mode !== 'speed' &&
      !ctx.playing &&
      this.knobFrame !== null &&
      Math.round(ctx.playhead) !== this.knobFrame;

    if (this.mode === 'scroll' && (zoomChanged || outsideSeek || lengthChanged)) {
      this.positionNonce = (this.positionNonce + 1) % 256;
      this.config = this.buildConfig(ctx, true);
      this.knobFrame = Math.round(ctx.playhead);
    } else if (this.mode === 'scroll') {
      const at = frameToScrollPosition(ctx.playhead, ctx.zoom).position;
      this.config = { ...this.config, detentPositions: nearestDetents(this.detentFrames(ctx), at, ctx.zoom) };
    } else if (this.mode === 'frames' && (outsideSeek || lengthChanged || zoomChanged)) {
      this.positionNonce = (this.positionNonce + 1) % 256;
      this.config = this.buildConfig(ctx, true);
      this.knobFrame = Math.round(ctx.playhead);
    } else if (this.mode === 'speed') {
      const b = speedBounds(Math.round(ctx.playhead), ctx.totalFrames);
      this.config = { ...this.config, minPosition: b.min, maxPosition: b.max };
    }
    this.flush();
  }

  private detentFrames(ctx: KnobContext): number[] {
    // The timeline end is an edit point at `totalFrames`; the last frame is one before it.
    const last = ctx.totalFrames - 1;
    return [...new Set(ctx.editFrames.map((f) => Math.min(f, last)))];
  }

  private buildConfig(ctx: KnobContext, withPosition: boolean): SmartKnobConfig {
    this.zoom = ctx.zoom;
    this.totalFrames = ctx.totalFrames;
    const nonce = this.positionNonce;
    switch (this.mode) {
      case 'scroll': {
        const { position, subPosition } = frameToScrollPosition(ctx.playhead, ctx.zoom);
        return {
          position: withPosition ? position : 0,
          subPositionUnit: withPosition ? subPosition : 0,
          positionNonce: nonce,
          minPosition: 0,
          maxPosition: scrollMaxPosition(ctx.totalFrames, ctx.zoom),
          positionWidthRadians: deg(8),
          detentStrengthUnit: 3,
          endstopStrengthUnit: 1,
          snapPoint: 0.7,
          text: MODE_TEXT.scroll,
          detentPositions: nearestDetents(this.detentFrames(ctx), position, ctx.zoom),
          snapPointBias: 0,
          ledHue: hue(0),
        };
      }
      case 'frames':
        return {
          position: Math.floor(ctx.playhead),
          subPositionUnit: 0,
          positionNonce: nonce,
          minPosition: 0,
          maxPosition: ctx.totalFrames - 1,
          positionWidthRadians: deg(frameDetentDegrees(ctx.zoom)),
          detentStrengthUnit: 1,
          endstopStrengthUnit: 1,
          snapPoint: 1.1,
          text: MODE_TEXT.frames,
          detentPositions: [],
          snapPointBias: 0,
          ledHue: hue(120),
        };
      case 'speed': {
        const b = speedBounds(Math.round(ctx.playhead), ctx.totalFrames);
        // Normally 0 (stopped); when the editor started playback, the detent for its speed.
        const position = Math.max(b.min, Math.min(b.max, knobForSpeed(this.speed)));
        return {
          position,
          subPositionUnit: 0,
          positionNonce: nonce,
          minPosition: b.min,
          maxPosition: b.max,
          positionWidthRadians: deg(30),
          detentStrengthUnit: 1,
          endstopStrengthUnit: 1,
          snapPoint: 0.5,
          text: MODE_TEXT.speed,
          detentPositions: [],
          snapPointBias: 0.4,
          ledHue: hue(240),
        };
      }
    }
  }

  /** Send the current config if it differs from the last one sent. */
  private flush(): void {
    if (!this.config) return;
    const key = JSON.stringify(this.config);
    if (key === this.lastSent) return;
    this.lastSent = key;
    this.send(this.config);
  }
}

function clamp(x: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, x));
}
