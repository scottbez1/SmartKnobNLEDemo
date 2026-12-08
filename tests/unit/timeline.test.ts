import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addClip,
  addTrack,
  clipsUsingMedia,
  copyClips,
  deleteClips,
  editPoints,
  emptyProject,
  insertTrack,
  isTrackAudible,
  moveClipTo,
  moveClips,
  moveTrack,
  pasteClips,
  placeMedia,
  removeMedia,
  removeTrack,
  snapFrame,
  splitAt,
  splitClip,
  totalFrames,
  trimClip,
  updateTrack,
} from '../../src/core/timeline.ts';
import { canRedo, commit, createHistory, redo, undo } from '../../src/core/history.ts';
import type { Clip, MediaClip, Project } from '../../src/core/types.ts';

function setup(): { p: Project; v1: string; a1: string } {
  let p = emptyProject();
  p = {
    ...p,
    media: {
      vid: { id: 'vid', name: 'v.mp4', mimeType: 'video/mp4', durationFrames: 300, hasVideo: true, hasAudio: true, source: { type: 'file' } },
      aud: { id: 'aud', name: 'a.mp3', mimeType: 'audio/mpeg', durationFrames: 600, hasVideo: false, hasAudio: true, source: { type: 'file' } },
    },
  };
  return { p, v1: p.tracks[0].id, a1: p.tracks[1].id };
}

function media(id: string, trackId: string, start: number, duration: number, sourceIn = 0): MediaClip {
  return { id, kind: 'media', mediaId: 'vid', trackId, start, duration, sourceIn };
}

const byId = (p: Project, id: string): Clip => p.clips.find((c) => c.id === id)!;
const onTrack = (p: Project, t: string) =>
  p.clips.filter((c) => c.trackId === t).sort((a, b) => a.start - b.start);

test('addClip overwrites overlapping clips', () => {
  let { p, v1 } = setup();
  p = addClip(p, media('a', v1, 0, 100));
  p = addClip(p, media('b', v1, 40, 20));
  const clips = onTrack(p, v1);
  assert.deepEqual(
    clips.map((c) => [c.start, c.duration, (c as MediaClip).sourceIn]),
    [
      [0, 40, 0],
      [40, 20, 0],
      [60, 40, 60],
    ],
  );
  assert.equal(totalFrames(p), 100);
});

test('moveClipTo moves across tracks of the same kind only', () => {
  let { p, v1, a1 } = setup();
  p = addTrack(p, 'video');
  const v2 = p.tracks[0].id;
  p = addClip(p, media('a', v1, 0, 50));
  p = moveClipTo(p, 'a', 10, v2);
  assert.equal(byId(p, 'a').trackId, v2);
  assert.equal(byId(p, 'a').start, 10);
  // Video clip cannot go onto an audio track.
  p = moveClipTo(p, 'a', 20, a1);
  assert.equal(byId(p, 'a').trackId, v2);
  assert.equal(byId(p, 'a').start, 20);
});

test('moveClips clamps at frame 0 and overwrites', () => {
  let { p, v1 } = setup();
  p = addClip(p, media('a', v1, 10, 20));
  p = addClip(p, media('b', v1, 50, 20));
  p = moveClips(p, ['a', 'b'], -100);
  assert.equal(byId(p, 'a').start, 0);
  assert.equal(byId(p, 'b').start, 40);
  p = moveClips(p, ['b'], -30); // b to 10..30 overlaps a (0..20)
  assert.equal(byId(p, 'a').duration, 10);
});

test('trimClip respects neighbors and source length', () => {
  let { p, v1 } = setup();
  p = addClip(p, media('a', v1, 0, 50));
  p = addClip(p, media('b', v1, 100, 50, 20));
  p = trimClip(p, 'a', 'end', 1000);
  assert.equal(byId(p, 'a').duration, 100); // stopped by b
  p = trimClip(p, 'b', 'start', 0);
  // b can extend back by sourceIn (20) only, and also not past a's end (100)
  assert.equal(byId(p, 'b').start, 100);
  p = deleteClips(p, ['a']);
  p = trimClip(p, 'b', 'start', 0);
  assert.equal(byId(p, 'b').start, 80);
  assert.equal((byId(p, 'b') as MediaClip).sourceIn, 0);
  p = trimClip(p, 'b', 'end', 10_000);
  assert.equal(byId(p, 'b').duration, 300); // full source
  p = trimClip(p, 'b', 'start', 10_000);
  assert.equal(byId(p, 'b').duration, 1); // never below 1 frame
});

test('splitClip and razor', () => {
  let { p, v1, a1 } = setup();
  p = addClip(p, media('a', v1, 0, 100));
  p = addClip(p, { id: 'x', kind: 'media', mediaId: 'aud', trackId: a1, start: 0, duration: 100, sourceIn: 5 });
  assert.equal(splitClip(p, 'a', 0), p);
  p = splitAt(p, 30);
  assert.equal(p.clips.length, 4);
  const audio = onTrack(p, a1) as MediaClip[];
  assert.deepEqual(audio.map((c) => [c.start, c.duration, c.sourceIn]), [
    [0, 30, 5],
    [30, 70, 35],
  ]);
});

test('copy/paste keeps relative layout and creates new ids', () => {
  let { p, v1 } = setup();
  p = addClip(p, media('a', v1, 10, 10));
  p = addClip(p, media('b', v1, 30, 10));
  const cb = copyClips(p, ['a', 'b'])!;
  const r = pasteClips(p, cb, 100);
  assert.equal(r.ids.length, 2);
  assert.deepEqual(
    r.ids.map((id) => byId(r.project, id).start),
    [100, 120],
  );
  assert.equal(totalFrames(r.project), 130);
});

test('editPoints and snapping', () => {
  let { p, v1, a1 } = setup();
  p = addClip(p, media('a', v1, 10, 20));
  p = addClip(p, { id: 'x', kind: 'media', mediaId: 'aud', trackId: a1, start: 5, duration: 50, sourceIn: 0 });
  assert.deepEqual(editPoints(p), [0, 5, 10, 30, 55]);
  assert.deepEqual(editPoints(p, ['x']), [0, 10, 30, 55]);
  assert.equal(snapFrame(28, [0, 10, 30], 3), 30);
  assert.equal(snapFrame(20, [0, 10, 30], 3), 20);
});

test('tracks: add/remove/solo', () => {
  let { p, a1 } = setup();
  p = addTrack(p, 'audio');
  const a2 = p.tracks[p.tracks.length - 1].id;
  p = addClip(p, { id: 'x', kind: 'media', mediaId: 'aud', trackId: a1, start: 0, duration: 10, sourceIn: 0 });
  p = updateTrack(p, a2, { solo: true });
  assert.equal(isTrackAudible(p, p.tracks.find((t) => t.id === a1)!), false);
  p = removeTrack(p, a1);
  assert.equal(p.clips.length, 0);
});

test('history undo/redo', () => {
  let h = createHistory(1);
  h = commit(h, 2);
  h = commit(h, 3);
  h = undo(h);
  assert.equal(h.present, 2);
  assert.ok(canRedo(h));
  h = redo(h);
  assert.equal(h.present, 3);
  h = undo(undo(h));
  h = commit(h, 9);
  assert.equal(h.present, 9);
  assert.equal(canRedo(h), false);
  assert.equal(undo(h).present, 1);
});

test('changeFrameRate keeps clips in place in time and adjacent', async () => {
  const { changeFrameRate } = await import('../../src/core/timeline.ts');
  let { p, v1 } = setup(); // 30 fps, media 300 frames (10 s)
  p = { ...p, media: { ...p.media, vid: { ...p.media.vid, durationSec: 10 } } };
  p = addClip(p, media('a', v1, 0, 45, 15));
  p = addClip(p, { ...media('b', v1, 45, 60, 100), transitionIn: { type: 'dissolve', duration: 20 } });
  const q = changeFrameRate(p, 24);
  assert.equal(q.fps, 24);
  assert.equal(q.media.vid.durationFrames, 240);
  const a = byId(q, 'a') as MediaClip;
  const b = byId(q, 'b') as MediaClip;
  assert.deepEqual([a.start, a.duration, a.sourceIn], [0, 36, 12]);
  assert.equal(b.start, a.start + a.duration, 'still adjacent');
  assert.deepEqual([b.duration, b.sourceIn, b.transitionIn!.duration], [48, 80, 16]);
  // And back again.
  const r = changeFrameRate(q, 30);
  assert.deepEqual([byId(r, 'b').start, byId(r, 'b').duration], [45, 60]);
});

test('linked video/audio pairs move, trim, split and paste together', async () => {
  const t = await import('../../src/core/timeline.ts');
  const c = await import('../../src/core/compose.ts');
  let { p, v1, a1 } = setup();
  const [v, a] = t.clipsForMedia(p.media.vid, 10, v1, a1, 0, 100);
  assert.equal(v.linkId, a.linkId);
  p = t.addClip(t.addClip(p, v), a);
  assert.equal(t.clipTrackKind(p, a), 'audio');
  assert.deepEqual(t.clipStreams(p, v), { video: true, audio: false });
  assert.deepEqual(t.withLinked(p, [v.id]).sort(), [v.id, a.id].sort());
  // Only the linked audio clip makes sound.
  assert.deepEqual(c.audioSegments(p).map((s) => s.clip.id), [a.id]);

  // Vertical move of the video only changes video tracks.
  p = t.addTrack(p, 'video');
  p = t.moveClips(p, [v.id, a.id], 5, -1, 'video');
  assert.equal(byId(p, v.id).trackId, p.tracks[0].id);
  assert.equal(byId(p, a.id).trackId, a1);
  assert.equal(byId(p, a.id).start, 15);

  // Linked trim keeps both edges together.
  p = t.trimLinked(p, v.id, 'end', 80);
  assert.equal(byId(p, v.id).start + byId(p, v.id).duration, 80);
  assert.equal(byId(p, a.id).start + byId(p, a.id).duration, 80);

  // Split keeps each half linked to its partner only.
  p = t.splitAt(p, 40, (x) => t.withLinked(p, [v.id]).includes(x.id));
  const rights = p.clips.filter((x) => x.start === 40);
  assert.equal(rights.length, 2);
  assert.equal(rights[0].linkId, rights[1].linkId);
  assert.notEqual(rights[0].linkId, byId(p, v.id).linkId);

  // Paste gets a fresh link id.
  const cb = t.copyClips(p, [v.id, a.id])!;
  const r = t.pasteClips(p, cb, 200);
  const pasted = r.ids.map((id) => byId(r.project, id));
  assert.equal(pasted[0].linkId, pasted[1].linkId);
  assert.notEqual(pasted[0].linkId, byId(p, v.id).linkId);
});

test('randomId works without crypto.randomUUID (plain http pages)', async () => {
  const { randomId } = await import('../../src/core/id.ts');
  const desc = Object.getOwnPropertyDescriptor(globalThis, 'crypto')!;
  const real = globalThis.crypto;
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: { getRandomValues: (a: Uint8Array) => real.getRandomValues(a) },
  });
  try {
    const ids = new Set(Array.from({ length: 1000 }, () => randomId()));
    assert.equal(ids.size, 1000);
    for (const id of ids) assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  } finally {
    Object.defineProperty(globalThis, 'crypto', desc);
  }
});

test('removeMedia drops the media and only the clips that play it; undo brings both back', () => {
  let { p, v1, a1 } = setup();
  p = addClip(p, media('a', v1, 0, 100));
  p = addClip(p, { ...media('b', a1, 0, 50), mediaId: 'aud' });
  p = addClip(p, { id: 't', kind: 'text', text: 'Hi', trackId: v1, start: 100, duration: 20 });
  assert.deepEqual(clipsUsingMedia(p, 'vid').map((c) => c.id), ['a']);
  let h = createHistory(p);
  h = commit(h, removeMedia(h.present, 'vid'));
  assert.deepEqual(Object.keys(h.present.media), ['aud']);
  assert.deepEqual(h.present.clips.map((c) => c.id).sort(), ['b', 't']);
  assert.equal(removeMedia(h.present, 'missing'), h.present);
  h = undo(h);
  assert.deepEqual(Object.keys(h.present.media).sort(), ['aud', 'vid']);
  assert.equal(h.present.clips.length, 3);
});

test('placeMedia puts picture and sound on the preferred tracks, or the defaults', () => {
  let { p, v1, a1 } = setup();
  p = addTrack(p, 'video'); // V2 goes on top
  const v2 = p.tracks[0].id;
  const vid = p.media.vid;
  // Default: V1 and A1, linked, overwriting what's there.
  let r = placeMedia(p, vid, 10);
  assert.deepEqual(r.project.clips.map((c) => [c.trackId, c.start]), [[v1, 10], [a1, 10]]);
  assert.equal(r.project.clips[0].linkId, r.project.clips[1].linkId);
  assert.deepEqual(r.ids, r.project.clips.map((c) => c.id));
  // Dropped on V2: picture there, sound still on A1.
  r = placeMedia(p, vid, 0, { video: v2 });
  assert.deepEqual(r.project.clips.map((c) => c.trackId), [v2, a1]);
  // A track of the wrong kind (or a gone one) is ignored.
  r = placeMedia(p, p.media.aud, 5.6, { audio: v2, video: 'gone' });
  assert.deepEqual(r.project.clips.map((c) => [c.trackId, c.start]), [[a1, 6]]);
  // No tracks of a kind yet: one is added.
  const bare = { ...p, tracks: p.tracks.filter((t) => t.kind === 'video') };
  r = placeMedia(bare, p.media.aud, 0);
  assert.equal(r.project.tracks.filter((t) => t.kind === 'audio').length, 1);
  assert.equal(r.project.clips.length, 1);
});

test('tracks: insert between, reorder, and numbering by position', () => {
  let p = emptyProject(); // V1, A1
  p = addTrack(p, 'video'); // V2 on top
  p = addTrack(p, 'audio'); // A2 at the bottom
  const names = () => p.tracks.map((t) => t.name).join(' ');
  assert.equal(names(), 'V2 V1 A1 A2');
  const v1 = p.tracks.find((t) => t.name === 'V1')!.id;
  const v2 = p.tracks.find((t) => t.name === 'V2')!.id;
  // A new track between V1 and V2 becomes V2; the old V2 becomes V3.
  const r = insertTrack(p, v1, 'above');
  p = r.project;
  assert.equal(names(), 'V3 V2 V1 A1 A2');
  assert.equal(p.tracks[1].id, r.trackId);
  assert.equal(p.tracks[0].id, v2);
  // Inserting below an audio track keeps audio together.
  const a1 = p.tracks.find((t) => t.name === 'A1')!.id;
  p = insertTrack(p, a1, 'below').project;
  assert.equal(names(), 'V3 V2 V1 A1 A2 A3');
  assert.equal(p.tracks[4].kind, 'audio');
  // Move the top video track to the bottom of the video tracks: it becomes V1.
  p = moveTrack(p, v2, 2);
  assert.equal(p.tracks[2].id, v2);
  assert.equal(p.tracks[2].name, 'V1');
  assert.deepEqual(p.tracks.slice(0, 3).map((t) => t.kind), ['video', 'video', 'video']);
  // Out-of-range positions clamp; video never crosses into audio.
  p = moveTrack(p, v2, 99);
  assert.equal(p.tracks[2].id, v2);
  // Clips stay on their track when it moves.
  p = addClip(p, { id: 't', kind: 'text', text: 'Hi', trackId: v2, start: 0, duration: 10 });
  p = moveTrack(p, v2, 0);
  assert.equal(p.clips[0].trackId, v2);
  assert.equal(p.tracks[0].name, 'V3');
  // Named tracks keep their name; removing renumbers the rest.
  p = updateTrack(p, v2, { name: 'Overlays' });
  p = removeTrack(p, p.tracks[1].id);
  assert.equal(names(), 'Overlays V1 A1 A2 A3');
});
