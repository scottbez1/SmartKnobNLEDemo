// Pure, immutable timeline editing operations.
//
// Conventions:
// - `project.tracks` is in display order (top to bottom). Video tracks come
//   first; the first video track is the top compositing layer.
// - Placing a clip uses overwrite semantics: anything already on the target
//   track in that range is trimmed, split or removed.
// - A video clip carries its own audio, which plays on its video track.

import {
  clipEnd,
  type Clip,
  type MediaClip,
  type Project,
  type Track,
  type TrackKind,
  type Transition,
} from './types.ts';

export function newId(): string {
  return crypto.randomUUID();
}

export function emptyProject(fps = 30, width = 1920, height = 1080): Project {
  return {
    fps,
    width,
    height,
    tracks: [
      makeTrack('video', 'V1'),
      makeTrack('audio', 'A1'),
    ],
    clips: [],
    media: {},
  };
}

export function makeTrack(kind: TrackKind, name: string): Track {
  return { id: newId(), kind, name, muted: false, solo: false, hidden: false };
}

export function totalFrames(p: Project): number {
  let end = 0;
  for (const c of p.clips) end = Math.max(end, clipEnd(c));
  return Math.max(1, end);
}

export function getTrack(p: Project, id: string): Track | undefined {
  return p.tracks.find((t) => t.id === id);
}

/** Which track kind a clip may live on. */
export function clipTrackKind(p: Project, c: Clip): TrackKind {
  if (c.kind === 'text') return 'video';
  const m = p.media[c.mediaId];
  return m && !m.hasVideo ? 'audio' : 'video';
}

// ---------------------------------------------------------------------------
// Tracks

export function addTrack(p: Project, kind: TrackKind): Project {
  const count = p.tracks.filter((t) => t.kind === kind).length;
  const track = makeTrack(kind, `${kind === 'video' ? 'V' : 'A'}${count + 1}`);
  // New video tracks go on top; new audio tracks go at the bottom.
  const tracks = kind === 'video' ? [track, ...p.tracks] : [...p.tracks, track];
  return { ...p, tracks };
}

export function removeTrack(p: Project, trackId: string): Project {
  return {
    ...p,
    tracks: p.tracks.filter((t) => t.id !== trackId),
    clips: p.clips.filter((c) => c.trackId !== trackId),
  };
}

export function updateTrack(
  p: Project,
  trackId: string,
  patch: Partial<Pick<Track, 'muted' | 'solo' | 'hidden' | 'name'>>,
): Project {
  return { ...p, tracks: p.tracks.map((t) => (t.id === trackId ? { ...t, ...patch } : t)) };
}

/** Whether a track should be heard, taking solo into account. */
export function isTrackAudible(p: Project, t: Track): boolean {
  if (t.muted) return false;
  const anySolo = p.tracks.some((x) => x.solo);
  return anySolo ? t.solo : true;
}

// ---------------------------------------------------------------------------
// Overwrite helper

/**
 * Remove everything on `trackId` in [start, end), trimming or splitting
 * clips that cross the range edges. Clips whose ids are in `exclude` are kept.
 */
export function clearRange(
  clips: Clip[],
  trackId: string,
  start: number,
  end: number,
  exclude: Set<string> = new Set(),
): Clip[] {
  if (end <= start) return clips;
  const out: Clip[] = [];
  for (const c of clips) {
    const cEnd = clipEnd(c);
    if (c.trackId !== trackId || exclude.has(c.id) || cEnd <= start || c.start >= end) {
      out.push(c);
      continue;
    }
    if (c.start < start) out.push({ ...c, duration: start - c.start });
    if (cEnd > end) out.push(trimHead(c, end));
  }
  return out;
}

/** Return the part of `c` from timeline frame `at` onward, as a new clip. */
function trimHead(c: Clip, at: number, id = newId()): Clip {
  const offset = at - c.start;
  const base = { ...c, id, start: at, duration: c.duration - offset, transitionIn: undefined };
  if (c.kind === 'media') return { ...base, sourceIn: (c as MediaClip).sourceIn + offset } as Clip;
  return base as Clip;
}

// ---------------------------------------------------------------------------
// Clips

export function addClip(p: Project, clip: Clip): Project {
  const cleared = clearRange(p.clips, clip.trackId, clip.start, clipEnd(clip));
  return { ...p, clips: [...cleared, clip] };
}

export function deleteClips(p: Project, ids: Iterable<string>): Project {
  const set = new Set(ids);
  if (set.size === 0) return p;
  return { ...p, clips: p.clips.filter((c) => !set.has(c.id)) };
}

/**
 * Move a group of clips by `deltaFrames`, and optionally by `trackDelta`
 * tracks (among tracks of the same kind). Overwrites whatever is in the way.
 */
export function moveClips(
  p: Project,
  ids: Iterable<string>,
  deltaFrames: number,
  trackDelta = 0,
): Project {
  const set = new Set(ids);
  const moving = p.clips.filter((c) => set.has(c.id));
  if (moving.length === 0) return p;

  // Don't let any clip go before frame 0.
  const minStart = Math.min(...moving.map((c) => c.start));
  const delta = Math.max(deltaFrames, -minStart);

  const byKind: Record<TrackKind, Track[]> = {
    video: p.tracks.filter((t) => t.kind === 'video'),
    audio: p.tracks.filter((t) => t.kind === 'audio'),
  };
  // Only allow a track change when every clip has somewhere to go.
  const targetTrack = (c: Clip): string | undefined => {
    if (trackDelta === 0) return c.trackId;
    const list = byKind[clipTrackKind(p, c)];
    const i = list.findIndex((t) => t.id === c.trackId);
    return list[i + trackDelta]?.id;
  };
  const allFit = moving.every((c) => targetTrack(c) !== undefined);

  const moved = moving.map((c) => ({
    ...c,
    start: c.start + delta,
    trackId: allFit ? targetTrack(c)! : c.trackId,
  }));
  if (delta === 0 && (!allFit || trackDelta === 0)) return p;

  // Keep array order stable so the UI doesn't reorder elements mid-drag.
  const byId = new Map(moved.map((m) => [m.id, m]));
  let clips = p.clips.map((c) => byId.get(c.id) ?? c);
  for (const m of moved) clips = clearRange(clips, m.trackId, m.start, clipEnd(m), set);
  return { ...p, clips };
}

/** Move one clip to an absolute start frame and track. */
export function moveClipTo(p: Project, id: string, start: number, trackId: string): Project {
  const c = p.clips.find((x) => x.id === id);
  if (!c) return p;
  const target = getTrack(p, trackId);
  if (!target || target.kind !== clipTrackKind(p, c)) trackId = c.trackId;
  const moved = { ...c, start: Math.max(0, start), trackId };
  if (moved.start === c.start && moved.trackId === c.trackId) return p;
  const clips = clearRange(
    p.clips.map((x) => (x.id === id ? moved : x)),
    moved.trackId,
    moved.start,
    clipEnd(moved),
    new Set([id]),
  );
  return { ...p, clips };
}

/** Limits a trim edge can reach: neighbors on the track and source length. */
export function trimBounds(p: Project, id: string): { minStart: number; maxEnd: number } {
  const c = p.clips.find((x) => x.id === id);
  if (!c) return { minStart: 0, maxEnd: 0 };
  let minStart = 0;
  let maxEnd = Infinity;
  for (const o of p.clips) {
    if (o.id === c.id || o.trackId !== c.trackId) continue;
    if (clipEnd(o) <= c.start) minStart = Math.max(minStart, clipEnd(o));
    if (o.start >= clipEnd(c)) maxEnd = Math.min(maxEnd, o.start);
  }
  if (c.kind === 'media') {
    const m = p.media[c.mediaId];
    minStart = Math.max(minStart, c.start - c.sourceIn);
    if (m) maxEnd = Math.min(maxEnd, c.start - c.sourceIn + m.durationFrames);
  }
  return { minStart, maxEnd };
}

/** Move a clip's start or end edge to `frame`, clamped to valid bounds. */
export function trimClip(p: Project, id: string, edge: 'start' | 'end', frame: number): Project {
  const c = p.clips.find((x) => x.id === id);
  if (!c) return p;
  const { minStart, maxEnd } = trimBounds(p, id);
  const end = clipEnd(c);
  let next: Clip;
  if (edge === 'start') {
    const s = Math.round(Math.min(Math.max(frame, minStart), end - 1));
    if (s === c.start) return p;
    const d = s - c.start;
    next = { ...c, start: s, duration: c.duration - d };
    if (next.kind === 'media') next = { ...next, sourceIn: (c as MediaClip).sourceIn + d };
  } else {
    const e = Math.round(Math.max(Math.min(frame, maxEnd), c.start + 1));
    if (e === end) return p;
    next = { ...c, duration: e - c.start };
  }
  return { ...p, clips: p.clips.map((x) => (x.id === id ? next : x)) };
}

/** Split one clip at a timeline frame. Returns the project unchanged if the frame is not inside the clip. */
export function splitClip(p: Project, id: string, frame: number): Project {
  const c = p.clips.find((x) => x.id === id);
  if (!c || frame <= c.start || frame >= clipEnd(c)) return p;
  const left = { ...c, duration: frame - c.start };
  const right = trimHead(c, frame);
  return { ...p, clips: p.clips.flatMap((x) => (x.id === id ? [left, right] : [x])) };
}

/** Razor: split every clip under `frame`, optionally only on some tracks or clips. */
export function splitAt(
  p: Project,
  frame: number,
  filter?: (c: Clip) => boolean,
): Project {
  let out = p;
  for (const c of p.clips) {
    if (filter && !filter(c)) continue;
    out = splitClip(out, c.id, frame);
  }
  return out;
}

export function setTransition(p: Project, id: string, t: Transition | undefined): Project {
  return {
    ...p,
    clips: p.clips.map((c) => (c.id === id ? { ...c, transitionIn: t } : c)),
  };
}

// ---------------------------------------------------------------------------
// Copy / paste

export interface ClipboardData {
  /** Clips with `start` relative to the earliest copied clip. */
  clips: Clip[];
}

export function copyClips(p: Project, ids: Iterable<string>): ClipboardData | null {
  const set = new Set(ids);
  const picked = p.clips.filter((c) => set.has(c.id));
  if (picked.length === 0) return null;
  const min = Math.min(...picked.map((c) => c.start));
  return { clips: picked.map((c) => ({ ...c, start: c.start - min })) };
}

/** Paste at `at` onto the original tracks (if they still exist). Returns new clip ids. */
export function pasteClips(
  p: Project,
  data: ClipboardData,
  at: number,
): { project: Project; ids: string[] } {
  let out = p;
  const ids: string[] = [];
  for (const c of data.clips) {
    if (!getTrack(out, c.trackId)) continue;
    if (c.kind === 'media' && !out.media[c.mediaId]) continue;
    const clip = { ...c, id: newId(), start: c.start + at };
    ids.push(clip.id);
    out = addClip(out, clip);
  }
  return { project: out, ids };
}

// ---------------------------------------------------------------------------
// Edit points & snapping

/** Sorted unique edit points: timeline start/end and every clip edge. */
export function editPoints(p: Project, excludeIds: Iterable<string> = []): number[] {
  const ex = new Set(excludeIds);
  const pts = new Set<number>([0, totalFrames(p)]);
  for (const c of p.clips) {
    if (ex.has(c.id)) continue;
    pts.add(c.start);
    pts.add(clipEnd(c));
  }
  return [...pts].sort((a, b) => a - b);
}

/** Snap `frame` to the nearest point within `threshold` frames, if any. */
export function snapFrame(frame: number, points: number[], threshold: number): number {
  let best = frame;
  let bestDist = threshold;
  for (const pt of points) {
    const d = Math.abs(pt - frame);
    if (d <= bestDist) {
      best = pt;
      bestDist = d;
    }
  }
  return best;
}

/** Clips visible/audible at `frame` on a given track. */
export function clipAt(p: Project, trackId: string, frame: number): Clip | undefined {
  return p.clips.find((c) => c.trackId === trackId && frame >= c.start && frame < clipEnd(c));
}

// ---------------------------------------------------------------------------
// Project settings

export const FRAME_RATES = [24, 25, 30, 50, 60] as const;

/**
 * Change the frame rate, keeping every clip at the same point in time.
 * Edges are converted (not lengths), so adjacent clips stay adjacent.
 */
export function changeFrameRate(p: Project, fps: number): Project {
  if (fps === p.fps || fps <= 0) return p;
  const k = fps / p.fps;
  const conv = (f: number) => Math.round(f * k);
  const media = Object.fromEntries(
    Object.entries(p.media).map(([id, m]) => [
      id,
      {
        ...m,
        durationFrames: Math.max(1, m.durationSec ? Math.floor(m.durationSec * fps) : Math.floor(m.durationFrames * k)),
      },
    ]),
  );
  const clips = p.clips.map((c): Clip => {
    const start = conv(c.start);
    const duration = Math.max(1, conv(c.start + c.duration) - start);
    const transitionIn = c.transitionIn && { ...c.transitionIn, duration: Math.max(2, conv(c.transitionIn.duration)) };
    if (c.kind !== 'media') return { ...c, start, duration, transitionIn };
    const max = media[c.mediaId]?.durationFrames ?? Infinity;
    const sourceIn = Math.max(0, Math.min(conv(c.sourceIn), max - duration));
    return { ...c, start, duration: Math.min(duration, max - sourceIn), sourceIn, transitionIn };
  });
  return { ...p, fps, media, clips };
}

export function setResolution(p: Project, width: number, height: number): Project {
  if (p.width === width && p.height === height) return p;
  return { ...p, width, height };
}
