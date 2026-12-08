// Pure description of what each track shows / plays at a given frame.

import { clipEnd, type Clip, type Project, type Track } from './types.ts';
import { clipStreams, isTrackAudible } from './timeline.ts';
import { focusAt, type FocusFrame } from './focus.ts';

export interface Layer {
  clip: Clip;
  /** Source frame to show (media clips). Clamped to the media's bounds. */
  sourceFrame: number;
  alpha: number;
}

export interface TrackFrame {
  layers: Layer[];
  /** A solid color drawn over this track's layers (dip transitions). */
  overlay?: { color: 'black' | 'white'; alpha: number };
  /**
   * Draw the layers additively (A·(1−p) + B·p): a true cross dissolve, so A
   * fades out wherever B doesn't cover it.
   */
  additive?: boolean;
  /** A focus clip on this track: zoom/spotlight what's below (see core/focus.ts). */
  focus?: FocusFrame;
}

interface Window {
  start: number;
  end: number;
}

function sourceFrameFor(p: Project, c: Clip, frame: number): number {
  if (c.kind !== 'media') return frame - c.start;
  const m = p.media[c.mediaId];
  const f = c.sourceIn + (frame - c.start);
  const max = m ? m.durationFrames - 1 : f;
  return Math.max(0, Math.min(max, f));
}

/** The clip on the same track that ends exactly where `c` starts. */
export function previousAdjacent(p: Project, c: Clip): Clip | undefined {
  return p.clips.find((o) => o.trackId === c.trackId && o.id !== c.id && clipEnd(o) === c.start);
}

/** The clip on the same track that starts exactly where `c` ends. */
export function nextAdjacent(p: Project, c: Clip): Clip | undefined {
  const end = clipEnd(c);
  return p.clips.find((o) => o.trackId === c.trackId && o.id !== c.id && o.start === end);
}

/** Frame range a clip's out-transition covers (only when nothing follows it). */
export function outTransitionWindow(p: Project, c: Clip): Window | undefined {
  const t = c.transitionOut;
  if (!t || t.duration <= 0 || nextAdjacent(p, c)) return undefined;
  const end = clipEnd(c);
  return { start: Math.max(c.start, end - t.duration), end };
}

/** Frame range a clip's in-transition covers. */
export function transitionWindow(p: Project, c: Clip): Window | undefined {
  const t = c.transitionIn;
  if (!t || t.duration <= 0) return undefined;
  const prev = previousAdjacent(p, c);
  if (!prev) return { start: c.start, end: Math.min(clipEnd(c), c.start + t.duration) };
  const half = Math.floor(t.duration / 2);
  return {
    start: Math.max(prev.start, c.start - half),
    end: Math.min(clipEnd(c), c.start - half + t.duration),
  };
}

export function trackFrameAt(p: Project, track: Track, frame: number): TrackFrame {
  const focus = focusAt(p, track, frame);
  if (focus) return { layers: [], focus };
  // Focus clips draw nothing themselves.
  const clips = p.clips.filter((c) => c.trackId === track.id && c.kind !== 'focus');

  for (const b of clips) {
    const win = transitionWindow(p, b);
    if (!win || frame < win.start || frame >= win.end) continue;
    const a = previousAdjacent(p, b);
    const type = b.transitionIn!.type;
    const len = win.end - win.start;
    const progress = (frame - win.start + 0.5) / len;
    const layerA = a && { clip: a, sourceFrame: sourceFrameFor(p, a, frame), alpha: 1 };
    const layerB = { clip: b, sourceFrame: sourceFrameFor(p, b, frame), alpha: 1 };

    if (type === 'dissolve') {
      layerB.alpha = progress;
      if (!layerA) return { layers: [layerB] };
      layerA.alpha = 1 - progress;
      return { layers: [layerA, layerB], additive: true };
    }
    const color = type === 'dipBlack' ? 'black' : 'white';
    if (frame < b.start) {
      // Fade the outgoing clip to the color.
      const span = b.start - win.start;
      return { layers: layerA ? [layerA] : [], overlay: { color, alpha: (frame - win.start + 0.5) / span } };
    }
    const span = win.end - b.start;
    return { layers: [layerB], overlay: { color, alpha: 1 - (frame - b.start + 0.5) / span } };
  }

  const c = clips.find((x) => frame >= x.start && frame < clipEnd(x));
  if (!c) return { layers: [] };
  const layer = { clip: c, sourceFrame: sourceFrameFor(p, c, frame), alpha: 1 };
  const out = outTransitionWindow(p, c);
  if (out && frame >= out.start) {
    // Fade out: dissolve to what's below, or dip to a color.
    const progress = (frame - out.start + 0.5) / (out.end - out.start);
    const type = c.transitionOut!.type;
    if (type === 'dissolve') return { layers: [{ ...layer, alpha: 1 - progress }] };
    return { layers: [layer], overlay: { color: type === 'dipBlack' ? 'black' : 'white', alpha: progress } };
  }
  return { layers: [layer] };
}

/** Video tracks in compositing order (bottom first), skipping hidden ones. */
export function videoTracksBottomUp(p: Project): Track[] {
  return p.tracks.filter((t) => t.kind === 'video' && !t.hidden).reverse();
}

// ---------------------------------------------------------------------------
// Audio

export interface AudioSegment {
  clip: Clip & { kind: 'media' };
  /** Timeline frames covered. */
  start: number;
  end: number;
  /** Source frame at `start`. */
  sourceStart: number;
  /** Fade-in / fade-out lengths in frames. */
  fadeIn: number;
  fadeOut: number;
}

/**
 * Audible media segments. Transitions become short fades: the incoming clip
 * fades in over the second half, the outgoing one fades out over the first.
 */
export function audioSegments(p: Project): AudioSegment[] {
  const out: AudioSegment[] = [];
  for (const t of p.tracks) {
    if (!isTrackAudible(p, t)) continue;
    for (const c of p.clips) {
      if (c.trackId !== t.id || c.kind !== 'media') continue;
      if (!clipStreams(p, c).audio) continue;
      const next = nextAdjacent(p, c);
      const prev = previousAdjacent(p, c);
      // Cut transitions fade over their half on each side; edge fades use the full length.
      const fadeIn = c.transitionIn ? (prev ? Math.ceil(c.transitionIn.duration / 2) : c.transitionIn.duration) : 0;
      const fadeOut = next
        ? next.transitionIn
          ? Math.floor(next.transitionIn.duration / 2)
          : 0
        : (c.transitionOut?.duration ?? 0);
      out.push({
        clip: c,
        start: c.start,
        end: clipEnd(c),
        sourceStart: c.sourceIn,
        fadeIn: Math.min(fadeIn, c.duration),
        fadeOut: Math.min(fadeOut, c.duration),
      });
    }
  }
  return out;
}
