// Focus: zoom into and/or spotlight part of the picture (e.g. one area of a
// screen recording). All geometry is in frame-relative units (0..1).
//
// The zoomed view is always kept inside the frame: when the area is near an
// edge, the view slides inward instead of centering on it, so no empty space
// past the edge of the video ever shows, and the area stays fully in view.

import { clipEnd, type FocusClip, type FrameRect, type Project, type Track } from './types.ts';

export const FULL: FrameRect = { x: 0, y: 0, w: 1, h: 1 };
export const MAX_ZOOM = 8;
export const MIN_REGION = 1 / MAX_ZOOM;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Keep a rectangle inside the frame (size first, then position). */
export function clampRect(r: FrameRect, minSize = 0.02): FrameRect {
  const w = clamp(r.w, minSize, 1);
  const h = clamp(r.h, minSize, 1);
  return { x: clamp(r.x, 0, 1 - w), y: clamp(r.y, 0, 1 - h), w, h };
}

/** How much a zoom on this area magnifies: enough to fit the whole area. */
export function zoomFor(region: FrameRect): number {
  return clamp(1 / Math.max(region.w, region.h), 1, MAX_ZOOM);
}

/**
 * The part of the frame shown when zoomed into `region`: the frame's shape,
 * just big enough to hold the area, centered on it, then slid back inside the
 * frame if it would cross an edge.
 */
export function zoomViewport(region: FrameRect): FrameRect {
  const s = 1 / zoomFor(region);
  const cx = region.x + region.w / 2;
  const cy = region.y + region.h / 2;
  return { x: clamp(cx - s / 2, 0, 1 - s), y: clamp(cy - s / 2, 0, 1 - s), w: s, h: s };
}

/** A square-in-frame-units area around a center for a given zoom (for the zoom slider). */
export function regionForZoom(region: FrameRect, zoom: number): FrameRect {
  const s = 1 / clamp(zoom, 1, MAX_ZOOM);
  const cx = region.x + region.w / 2;
  const cy = region.y + region.h / 2;
  return clampRect({ x: cx - s / 2, y: cy - s / 2, w: s, h: s }, MIN_REGION);
}

export function lerpRect(a: FrameRect, b: FrameRect, k: number): FrameRect {
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, w: a.w + (b.w - a.w) * k, h: a.h + (b.h - a.h) * k };
}

/** Smooth start and stop. */
export function ease(k: number): number {
  const t = clamp(k, 0, 1);
  return t * t * (3 - 2 * t);
}

function targetViewport(c: FocusClip): FrameRect {
  return c.mode === 'spotlight' ? FULL : zoomViewport(c.region);
}

export interface FocusFrame {
  clipId: string;
  /** Part of the frame to show, scaled up to fill it. */
  viewport: FrameRect;
  /** Area to keep bright, in frame units (before zooming), and how dark the rest gets. */
  spotlight?: { rect: FrameRect; dim: number };
}

/** The focus effect a track applies at a frame, if a focus clip is there. */
export function focusAt(p: Project, track: Track, frame: number): FocusFrame | undefined {
  const onTrack = p.clips.filter((c): c is FocusClip => c.trackId === track.id && c.kind === 'focus');
  const c = onTrack.find((x) => frame >= x.start && frame < clipEnd(x));
  if (!c) return undefined;
  const prev = onTrack.find((x) => clipEnd(x) === c.start);
  const next = onTrack.find((x) => x.start === clipEnd(c));
  const local = frame - c.start;
  const easeLen = Math.max(0, Math.min(c.ease, Math.floor(c.duration / 2)));
  const target = targetViewport(c);

  let viewport = target;
  let k = 1; // how far into the effect (for the spotlight's dimming)
  if (easeLen > 0 && local < easeLen) {
    // Ease in: from the full frame, or pan straight from the previous focus.
    k = ease((local + 0.5) / easeLen);
    viewport = lerpRect(prev ? targetViewport(prev) : FULL, target, k);
    if (prev && prev.mode !== 'zoom') k = 1;
  } else if (easeLen > 0 && !next && local >= c.duration - easeLen) {
    // Ease out back to the full frame (a following focus takes over instead).
    k = ease((c.duration - local - 0.5) / easeLen);
    viewport = lerpRect(FULL, target, k);
  }
  const spot = c.mode === 'zoom' ? undefined : { rect: c.region, dim: c.dim * k };
  return { clipId: c.id, viewport, spotlight: spot };
}
