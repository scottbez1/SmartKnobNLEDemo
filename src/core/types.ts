// Core timeline data model. All positions and durations are in frames.

export type TrackKind = 'video' | 'audio';

export interface Track {
  id: string;
  kind: TrackKind;
  name: string;
  muted: boolean;
  solo: boolean;
  hidden: boolean;
  /** Snapping for this track (unset = on): its clips snap and act as snap targets. */
  snap?: boolean;
  /** Show the track's automation area (keyframe curves) under it. */
  expanded?: boolean;
  /** Which parameters the automation area plots, in order. */
  lanes?: (keyof ClipAttrs)[];
}

export type TransitionType = 'dissolve' | 'dipBlack' | 'dipWhite';

export interface Transition {
  type: TransitionType;
  /** Length in frames. Centered on the clip's in-point. */
  duration: number;
}

interface ClipBase {
  id: string;
  trackId: string;
  /** Timeline frame where the clip begins. */
  start: number;
  /** Length on the timeline, in frames. */
  duration: number;
  /** Optional transition at the clip's in-point (a cut transition if a clip ends right there). */
  transitionIn?: Transition;
  /**
   * Optional transition at the clip's out-point, used only when no clip
   * starts right after it (otherwise that clip's `transitionIn` owns the cut).
   */
  transitionOut?: Transition;
  /** Clips sharing a link id (a video clip and its audio) edit together. */
  linkId?: string;
  /** Static attribute values (see core/params.ts); unset means the default. */
  attrs?: ClipAttrs;
  /** Keyframed attributes (see core/envelope.ts). */
  envelopes?: ClipEnvelopes;
}

/** Static per-clip attributes. */
export interface ClipAttrs {
  /** Audio level offset in dB. */
  gain?: number;
  /** Picture scale in percent. */
  zoomX?: number;
  zoomY?: number;
  /** Picture offset in percent of the frame width/height. */
  posX?: number;
  posY?: number;
  /** Rotation in degrees, clockwise. */
  rotation?: number;
  /** Opacity in percent. */
  opacity?: number;
  /**
   * Crop from each edge, in percent of the frame. Applied before zoom,
   * position and rotation, so the crop moves with the picture.
   */
  cropLeft?: number;
  cropTop?: number;
  cropRight?: number;
  cropBottom?: number;
}

/**
 * A keyframe. `t` is in SOURCE frames (the clip's media time), so keyframes
 * stay with the content when the clip is moved, trimmed or split.
 */
export interface EnvelopePoint {
  t: number;
  v: number;
}

/**
 * Keyframed attributes, one curve per parameter. Volume keyframes are added to
 * the static volume (dB offsets); every other parameter's keyframes are its
 * value. See core/params.ts.
 */
export type ClipEnvelopes = { [K in keyof ClipAttrs]?: EnvelopePoint[] };

export interface MediaClip extends ClipBase {
  kind: 'media';
  mediaId: string;
  /** Frame offset into the source media. */
  sourceIn: number;
  /**
   * Which part of the media this clip plays. Unset means everything the media
   * has (older projects, where a video clip also carried its audio).
   */
  stream?: 'video' | 'audio';
}

export interface TextClip extends ClipBase {
  kind: 'text';
  text: string;
  /** How the title looks; unset fields use the defaults (see core/titleStyle.ts). */
  style?: Partial<TitleStyle>;
}

export type TitleFont = 'sans' | 'serif' | 'condensed' | 'display' | 'script' | 'mono';
export type HAlign = 'left' | 'center' | 'right';
export type VAlign = 'top' | 'middle' | 'bottom';

/** A title's look. Sizes are relative so a title looks the same at any frame size. */
export interface TitleStyle {
  font: TitleFont;
  /** Font size in percent of the frame height. */
  size: number;
  bold: boolean;
  italic: boolean;
  /** How lines line up with each other. */
  align: HAlign;
  /** Where the text block sits in the frame (inside the title-safe margin). */
  anchorX: HAlign;
  anchorY: VAlign;
  /** Text color, #rrggbb. */
  color: string;
  /** Extra space between letters, in percent of the font size. */
  tracking: number;
  outline: boolean;
  outlineColor: string;
  /** Outline thickness in percent of the font size. */
  outlineWidth: number;
  shadow: boolean;
  shadowColor: string;
  /** Shadow opacity in percent. */
  shadowOpacity: number;
  /** Shadow softness, in percent of the font size. */
  shadowBlur: number;
  /** Shadow offset (down and right), in percent of the font size. */
  shadowDistance: number;
  /** A box behind the whole block, or a band behind each line (subtitle style). */
  background: 'none' | 'box' | 'lines';
  backgroundColor: string;
  /** Background opacity in percent. */
  backgroundOpacity: number;
}

/** A rectangle in frame-relative units: 0..1 across and down. */
export interface FrameRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * A focus clip: zooms into and/or spotlights part of the picture on the tracks
 * below it, for its duration (like an adjustment layer). See core/focus.ts.
 */
export interface FocusClip extends ClipBase {
  kind: 'focus';
  /** The area to focus on. */
  region: FrameRect;
  /** Zoom into the area, dim everything else, or both. */
  mode: 'zoom' | 'spotlight' | 'both';
  /** Frames to ease in at the start and out at the end. */
  ease: number;
  /** How dark the spotlight makes the rest of the picture, 0..1. */
  dim: number;
}

export type Clip = MediaClip | TextClip | FocusClip;

export interface MediaInfo {
  id: string;
  name: string;
  mimeType: string;
  /** Source length in project frames. */
  durationFrames: number;
  /** Exact source length in seconds, used when the frame rate changes. */
  durationSec?: number;
  hasVideo: boolean;
  hasAudio: boolean;
  width?: number;
  height?: number;
  source: MediaSourceSpec;
}

export type MediaSourceSpec =
  | { type: 'file' }
  /** Fetched from a URL relative to the page (bundled demo media). */
  | { type: 'url'; url: string; credit?: string }
  | { type: 'synthetic'; preset: SyntheticPreset };

/** Parameters for procedurally generated demo media. */
export interface SyntheticPreset {
  /** Base hue in degrees. */
  hue: number;
  label: string;
  pattern: 'bars' | 'orbit' | 'waves' | 'grid';
  /** Tone frequency in Hz for generated audio; omit for silence. */
  toneHz?: number;
  /** For audio-only media: a simple melody (Hz per beat). */
  melody?: number[];
}

export interface Project {
  fps: number;
  width: number;
  height: number;
  tracks: Track[];
  clips: Clip[];
  media: Record<string, MediaInfo>;
}

export function clipEnd(c: Clip): number {
  return c.start + c.duration;
}
