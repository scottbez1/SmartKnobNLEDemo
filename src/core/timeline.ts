// Pure, immutable timeline editing operations.
//
// Conventions:
// - `project.tracks` is in display order (top to bottom). Video tracks come
//   first; the first video track is the top compositing layer.
// - Placing a clip uses overwrite semantics: anything already on the target
//   track in that range is trimmed, split or removed.
// - A video clip carries its own audio, which plays on its video track.

import { randomId } from './id.ts';
import { rescaleEnvelopes } from './envelope.ts';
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
  return randomId();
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
  if (c.kind === 'text' || c.kind === 'focus') return 'video';
  if (c.stream) return c.stream;
  const m = p.media[c.mediaId];
  return m && !m.hasVideo ? 'audio' : 'video';
}

/** Whether a clip shows picture and/or plays sound. */
export function clipStreams(p: Project, c: Clip): { video: boolean; audio: boolean } {
  if (c.kind === 'text') return { video: true, audio: false };
  if (c.kind === 'focus') return { video: false, audio: false }; // an effect, not a picture
  const m = p.media[c.mediaId];
  if (!m) return { video: false, audio: false };
  if (c.stream === 'video') return { video: m.hasVideo, audio: false };
  if (c.stream === 'audio') return { video: false, audio: m.hasAudio };
  return { video: m.hasVideo, audio: m.hasAudio };
}

/** `ids` plus every clip linked to one of them. */
export function withLinked(p: Project, ids: Iterable<string>): string[] {
  const set = new Set(ids);
  const links = new Set(p.clips.filter((c) => set.has(c.id) && c.linkId).map((c) => c.linkId));
  if (links.size === 0) return [...set];
  for (const c of p.clips) if (c.linkId && links.has(c.linkId)) set.add(c.id);
  return [...set];
}

/**
 * Clips for placing media on the timeline. Media with both picture and sound
 * becomes a linked pair: video on `videoTrack`, audio on `audioTrack`.
 */
export function clipsForMedia(
  m: { id: string; hasVideo: boolean; hasAudio: boolean; durationFrames: number },
  start: number,
  videoTrack: string | undefined,
  audioTrack: string | undefined,
  sourceIn = 0,
  duration = m.durationFrames - sourceIn,
): Clip[] {
  const base = { kind: 'media' as const, mediaId: m.id, start, duration, sourceIn };
  if (m.hasVideo && m.hasAudio && videoTrack && audioTrack) {
    const linkId = newId();
    return [
      { ...base, id: newId(), trackId: videoTrack, stream: 'video', linkId },
      { ...base, id: newId(), trackId: audioTrack, stream: 'audio', linkId },
    ];
  }
  const track = m.hasVideo ? videoTrack : audioTrack;
  return track ? [{ ...base, id: newId(), trackId: track }] : [];
}

/** Where new media goes by default: the bottom video track (V1), the first audio track. */
export function defaultTrackFor(p: Project, kind: TrackKind): string | undefined {
  const list = p.tracks.filter((t) => t.kind === kind);
  return kind === 'video' ? list[list.length - 1]?.id : list[0]?.id;
}

/**
 * Place media at `start` as new clips (picture and sound linked).
 * `prefer` names tracks to use for each kind (such as the track it was dropped
 * on); otherwise the default tracks are used, added if the project has none.
 */
export function placeMedia(
  p: Project,
  m: { id: string; hasVideo: boolean; hasAudio: boolean; durationFrames: number },
  start: number,
  prefer: Partial<Record<TrackKind, string | undefined>> = {},
): { project: Project; ids: string[] } {
  let proj = p;
  const pick = (kind: TrackKind) => {
    const want = prefer[kind];
    return want && getTrack(proj, want)?.kind === kind ? want : defaultTrackFor(proj, kind);
  };
  if (m.hasVideo && !pick('video')) proj = addTrack(proj, 'video');
  if (m.hasAudio && !pick('audio')) proj = addTrack(proj, 'audio');
  const clips = clipsForMedia(m, Math.max(0, Math.round(start)), pick('video'), pick('audio'));
  for (const c of clips) proj = addClip(proj, c);
  return { project: proj, ids: clips.map((c) => c.id) };
}

// ---------------------------------------------------------------------------
// Tracks

export function addTrack(p: Project, kind: TrackKind): Project {
  const track = makeTrack(kind, kind === 'video' ? 'V' : 'A');
  // New video tracks go on top; new audio tracks go at the bottom.
  const tracks = kind === 'video' ? [track, ...p.tracks] : [...p.tracks, track];
  return renumberTracks({ ...p, tracks });
}

/** Add a track of the same kind directly above or below `refId`. */
export function insertTrack(p: Project, refId: string, where: 'above' | 'below'): { project: Project; trackId: string } {
  const i = p.tracks.findIndex((t) => t.id === refId);
  if (i < 0) return { project: p, trackId: '' };
  const kind = p.tracks[i].kind;
  const track = makeTrack(kind, kind === 'video' ? 'V' : 'A');
  const tracks = [...p.tracks];
  tracks.splice(where === 'above' ? i : i + 1, 0, track);
  return { project: renumberTracks({ ...p, tracks }), trackId: track.id };
}

/**
 * Move a track to position `to` among the tracks of its kind (0 = top).
 * Video tracks always stay above audio tracks.
 */
export function moveTrack(p: Project, trackId: string, to: number): Project {
  const t = p.tracks.find((x) => x.id === trackId);
  if (!t) return p;
  const same = p.tracks.filter((x) => x.kind === t.kind);
  const from = same.indexOf(t);
  const dest = Math.max(0, Math.min(same.length - 1, to));
  if (dest === from) return p;
  same.splice(from, 1);
  same.splice(dest, 0, t);
  const video = t.kind === 'video' ? same : p.tracks.filter((x) => x.kind === 'video');
  const audio = t.kind === 'audio' ? same : p.tracks.filter((x) => x.kind === 'audio');
  return renumberTracks({ ...p, tracks: [...video, ...audio] });
}

const AUTO_NAME = /^[VA]\d*$/;

/**
 * Number tracks by position, like other editors: V1 is the bottom video
 * track, A1 the top audio track. Tracks given their own name keep it.
 */
export function renumberTracks(p: Project): Project {
  const video = p.tracks.filter((t) => t.kind === 'video');
  const audio = p.tracks.filter((t) => t.kind === 'audio');
  const name = (t: Track) => (t.kind === 'video' ? `V${video.length - video.indexOf(t)}` : `A${audio.indexOf(t) + 1}`);
  let changed = false;
  const tracks = p.tracks.map((t) => {
    if (!AUTO_NAME.test(t.name) || t.name === name(t)) return t;
    changed = true;
    return { ...t, name: name(t) };
  });
  return changed ? { ...p, tracks } : p;
}

export function removeTrack(p: Project, trackId: string): Project {
  return renumberTracks({
    ...p,
    tracks: p.tracks.filter((t) => t.id !== trackId),
    clips: p.clips.filter((c) => c.trackId !== trackId),
  });
}

export function updateTrack(
  p: Project,
  trackId: string,
  patch: Partial<Pick<Track, 'muted' | 'solo' | 'hidden' | 'name' | 'snap' | 'expanded' | 'lanes'>>,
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
    if (c.start < start) out.push({ ...c, duration: start - c.start, transitionOut: undefined });
    if (cEnd > end) out.push(trimHead(c, end));
  }
  return out;
}

/** Return the part of `c` from timeline frame `at` onward, as a new clip. */
function trimHead(c: Clip, at: number, id = newId()): Clip {
  const offset = at - c.start;
  const base = { ...c, id, start: at, duration: c.duration - offset, transitionIn: undefined, linkId: undefined };
  // (The tail keeps the original out-transition.)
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

/** Clips that play `mediaId`. */
export function clipsUsingMedia(p: Project, mediaId: string): MediaClip[] {
  return p.clips.filter((c): c is MediaClip => c.kind === 'media' && c.mediaId === mediaId);
}

/** Take media out of the project, along with every clip that plays it. */
export function removeMedia(p: Project, mediaId: string): Project {
  if (!p.media[mediaId]) return p;
  const media = { ...p.media };
  delete media[mediaId];
  return { ...p, media, clips: p.clips.filter((c) => !(c.kind === 'media' && c.mediaId === mediaId)) };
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
  /** Only clips of this kind change track (linked partners stay on theirs). */
  trackKind?: TrackKind,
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
    const kind = clipTrackKind(p, c);
    if (trackDelta === 0 || (trackKind && kind !== trackKind)) return c.trackId;
    const list = byKind[kind];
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
export function splitClip(p: Project, id: string, frame: number, rightLinkId?: string): Project {
  const c = p.clips.find((x) => x.id === id);
  if (!c || frame <= c.start || frame >= clipEnd(c)) return p;
  const left = { ...c, duration: frame - c.start, transitionOut: undefined };
  const right = { ...trimHead(c, frame), linkId: rightLinkId };
  return { ...p, clips: p.clips.flatMap((x) => (x.id === id ? [left, right] : [x])) };
}

/**
 * Trim an edge of `id` and of linked clips whose same edge lines up with it,
 * keeping the group in sync (the most restrictive limit wins).
 */
export function trimLinked(p: Project, id: string, edge: 'start' | 'end', frame: number): Project {
  const c = p.clips.find((x) => x.id === id);
  if (!c) return p;
  const edgeOf = (x: Clip) => (edge === 'start' ? x.start : clipEnd(x));
  const group = p.clips.filter((x) => x.id === id || (c.linkId && x.linkId === c.linkId && edgeOf(x) === edgeOf(c)));
  // Where each clip would end up on its own; take the one that moved least.
  let target = frame;
  for (const g of group) {
    const t = trimClip(p, g.id, edge, frame);
    const moved = t.clips.find((x) => x.id === g.id)!;
    const e = edgeOf(moved);
    if (Math.abs(e - edgeOf(c)) < Math.abs(target - edgeOf(c))) target = e;
  }
  let out = p;
  for (const g of group) out = trimClip(out, g.id, edge, target);
  return out;
}

/** Razor: split every clip under `frame`, optionally only on some tracks or clips. */
export function splitAt(
  p: Project,
  frame: number,
  filter?: (c: Clip) => boolean,
): Project {
  let out = p;
  // Right-hand pieces of a linked group stay linked to each other.
  const newLinks = new Map<string, string>();
  for (const c of p.clips) {
    if (filter && !filter(c)) continue;
    let link: string | undefined;
    if (c.linkId) {
      link = newLinks.get(c.linkId) ?? newId();
      newLinks.set(c.linkId, link);
    }
    out = splitClip(out, c.id, frame, link);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Transitions at clip edges

export type Edge = 'in' | 'out';

/** A transition is identified by the clip that owns it and which edge. */
export interface TransitionRef {
  clipId: string;
  edge: Edge;
}

function adjacentAfter(p: Project, c: Clip): Clip | undefined {
  const end = clipEnd(c);
  return p.clips.find((o) => o.trackId === c.trackId && o.id !== c.id && o.start === end);
}
function adjacentBefore(p: Project, c: Clip): Clip | undefined {
  return p.clips.find((o) => o.trackId === c.trackId && o.id !== c.id && clipEnd(o) === c.start);
}

/**
 * Where a transition at a clip's edge is stored. A clip's end that touches the
 * next clip is that cut, owned by the next clip's in-transition.
 */
export function transitionOwner(p: Project, clipId: string, edge: Edge): TransitionRef | undefined {
  const c = p.clips.find((x) => x.id === clipId);
  if (!c) return undefined;
  if (edge === 'out') {
    const next = adjacentAfter(p, c);
    if (next) return { clipId: next.id, edge: 'in' };
  }
  return { clipId, edge };
}

export function getTransition(p: Project, ref: TransitionRef): Transition | undefined {
  const c = p.clips.find((x) => x.id === ref.clipId);
  return ref.edge === 'in' ? c?.transitionIn : c?.transitionOut;
}

/** Longest a transition at this edge can be (it must fit inside the clips it touches). */
export function maxTransition(p: Project, ref: TransitionRef): number {
  const c = p.clips.find((x) => x.id === ref.clipId);
  if (!c) return 0;
  if (ref.edge === 'in') {
    const prev = adjacentBefore(p, c);
    return prev ? 2 * Math.min(prev.duration, c.duration) : c.duration;
  }
  return c.duration;
}

/** Set or clear (t = undefined) the transition at a clip edge. Durations are clamped to fit. */
export function setEdgeTransition(p: Project, clipId: string, edge: Edge, t: Transition | undefined): Project {
  const ref = transitionOwner(p, clipId, edge);
  if (!ref) return p;
  const fitted = t && { ...t, duration: Math.max(2, Math.min(Math.round(t.duration), maxTransition(p, ref))) };
  const key = ref.edge === 'in' ? 'transitionIn' : 'transitionOut';
  return { ...p, clips: p.clips.map((c) => (c.id === ref.clipId ? { ...c, [key]: fitted } : c)) };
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
  const links = new Map<string, string>();
  for (const c of data.clips) {
    if (!getTrack(out, c.trackId)) continue;
    if (c.kind === 'media' && !out.media[c.mediaId]) continue;
    let linkId = c.linkId;
    if (linkId) {
      if (!links.has(linkId)) links.set(linkId, newId());
      linkId = links.get(linkId);
    }
    const clip = { ...c, id: newId(), start: c.start + at, linkId };
    ids.push(clip.id);
    out = addClip(out, clip);
  }
  return { project: out, ids };
}

// ---------------------------------------------------------------------------
// Edit points & snapping

/** Sorted unique edit points: timeline start/end and every clip edge. */
export function editPoints(
  p: Project,
  excludeIds: Iterable<string> = [],
  include: (c: Clip) => boolean = () => true,
): number[] {
  const ex = new Set(excludeIds);
  const pts = new Set<number>([0, totalFrames(p)]);
  for (const c of p.clips) {
    if (ex.has(c.id) || !include(c)) continue;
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
    const transitionOut = c.transitionOut && { ...c.transitionOut, duration: Math.max(2, conv(c.transitionOut.duration)) };
    const envelopes = rescaleEnvelopes(c.envelopes, k);
    if (c.kind === 'focus') return { ...c, start, duration, ease: conv(c.ease) };
    if (c.kind !== 'media') return { ...c, start, duration, transitionIn, transitionOut, envelopes };
    const max = media[c.mediaId]?.durationFrames ?? Infinity;
    const sourceIn = Math.max(0, Math.min(conv(c.sourceIn), max - duration));
    return { ...c, start, duration: Math.min(duration, max - sourceIn), sourceIn, transitionIn, transitionOut, envelopes };
  });
  return { ...p, fps, media, clips };
}

export function setResolution(p: Project, width: number, height: number): Project {
  if (p.width === width && p.height === height) return p;
  return { ...p, width, height };
}
