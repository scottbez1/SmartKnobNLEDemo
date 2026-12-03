// Keyframe envelopes. Points are in source frames, sorted, linear in between,
// flat before the first and after the last point.

import type { Clip, ClipAttrs, ClipEnvelopes, EnvelopePoint, MediaClip } from './types.ts';

export function evalEnvelope(points: EnvelopePoint[] | undefined, t: number, fallback = 0): number {
  if (!points || points.length === 0) return fallback;
  if (t <= points[0].t) return points[0].v;
  const last = points[points.length - 1];
  if (t >= last.t) return last.v;
  for (let i = 1; i < points.length; i++) {
    const b = points[i];
    if (t <= b.t) {
      const a = points[i - 1];
      const k = b.t === a.t ? 1 : (t - a.t) / (b.t - a.t);
      return a.v + (b.v - a.v) * k;
    }
  }
  return last.v;
}

function sorted(points: EnvelopePoint[]): EnvelopePoint[] {
  return [...points].sort((a, b) => a.t - b.t);
}

/** Source frame shown at a timeline frame. */
export function sourceFrameAt(c: MediaClip, frame: number): number {
  return c.sourceIn + (frame - c.start);
}

/** Add or replace a point at `t` (whole source frames). */
export function addPoint(points: EnvelopePoint[] | undefined, t: number, v: number): EnvelopePoint[] {
  const rt = Math.round(t);
  return sorted([...(points ?? []).filter((p) => p.t !== rt), { t: rt, v }]);
}

/** Move point `i`, keeping it between its neighbours. */
export function movePoint(points: EnvelopePoint[], i: number, t: number, v: number): EnvelopePoint[] {
  const lo = i > 0 ? points[i - 1].t + 1 : -Infinity;
  const hi = i < points.length - 1 ? points[i + 1].t - 1 : Infinity;
  const out = [...points];
  out[i] = { t: Math.round(Math.max(lo, Math.min(hi, t))), v };
  return out;
}

export function removePoint(points: EnvelopePoint[], i: number): EnvelopePoint[] {
  return points.filter((_, j) => j !== i);
}

/** Points that matter for a clip's visible range, plus the values at its edges. */
export function pointsInClip(c: MediaClip, points: EnvelopePoint[] | undefined): EnvelopePoint[] {
  if (!points) return [];
  const a = c.sourceIn;
  const b = c.sourceIn + c.duration;
  return points.filter((p) => p.t >= a && p.t <= b);
}

/** Rescale point times for a frame-rate change. */
export function rescalePoints(points: EnvelopePoint[] | undefined, k: number): EnvelopePoint[] | undefined {
  if (!points) return undefined;
  const out: EnvelopePoint[] = [];
  for (const p of points) {
    const t = Math.round(p.t * k);
    if (out.length && out[out.length - 1].t === t) out[out.length - 1] = { t, v: p.v };
    else out.push({ t, v: p.v });
  }
  return out;
}

/** Set (or clear, with an empty list) one parameter's keyframes on a clip. */
export function withEnvelope(c: Clip, id: keyof ClipAttrs, points: EnvelopePoint[]): Clip {
  const envelopes: ClipEnvelopes = { ...c.envelopes };
  if (points.length) envelopes[id] = points;
  else delete envelopes[id];
  return { ...c, envelopes: Object.keys(envelopes).length ? envelopes : undefined };
}

/** Set (or clear) a clip's volume keyframes. */
export function withGainEnvelope(c: Clip, points: EnvelopePoint[]): Clip {
  return withEnvelope(c, 'gain', points);
}

/** Rescale every keyframe curve on a clip for a frame-rate change. */
export function rescaleEnvelopes(envs: ClipEnvelopes | undefined, k: number): ClipEnvelopes | undefined {
  if (!envs) return undefined;
  const out: ClipEnvelopes = {};
  for (const [id, pts] of Object.entries(envs) as [keyof ClipAttrs, EnvelopePoint[]][]) {
    const r = rescalePoints(pts, k);
    if (r && r.length) out[id] = r;
  }
  return Object.keys(out).length ? out : undefined;
}

export function dbToGain(db: number): number {
  return db <= -60 ? 0 : Math.pow(10, db / 20);
}
