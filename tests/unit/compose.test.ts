import { test } from 'node:test';
import assert from 'node:assert/strict';
import { audioSegments, trackFrameAt, transitionWindow, videoTracksBottomUp } from '../../src/core/compose.ts';
import { addClip, addTrack, emptyProject, updateTrack } from '../../src/core/timeline.ts';
import type { MediaClip, Project } from '../../src/core/types.ts';

function setup(): Project {
  const p = emptyProject();
  return {
    ...p,
    media: {
      m: { id: 'm', name: 'm', mimeType: 'video/mp4', durationFrames: 100, hasVideo: true, hasAudio: true, source: { type: 'file' } },
    },
  };
}
const clip = (id: string, trackId: string, start: number, duration: number, sourceIn = 0): MediaClip => ({
  id, kind: 'media', mediaId: 'm', trackId, start, duration, sourceIn,
});

test('plain clip shows the right source frame', () => {
  let p = setup();
  const v = p.tracks[0];
  p = addClip(p, clip('a', v.id, 10, 20, 5));
  assert.deepEqual(trackFrameAt(p, v, 9).layers, []);
  const tf = trackFrameAt(p, v, 12);
  assert.equal(tf.layers[0].sourceFrame, 7);
  assert.equal(tf.layers[0].alpha, 1);
});

test('cross dissolve is centered on the cut and blends A into B', () => {
  let p = setup();
  const v = p.tracks[0];
  p = addClip(p, clip('a', v.id, 0, 30));
  p = addClip(p, { ...clip('b', v.id, 30, 30, 40), transitionIn: { type: 'dissolve', duration: 10 } });
  assert.deepEqual(transitionWindow(p, p.clips[1]), { start: 25, end: 35 });
  const early = trackFrameAt(p, v, 25);
  assert.deepEqual(early.layers.map((l) => l.clip.id), ['a', 'b']);
  assert.ok(early.layers[1].alpha < 0.1);
  // B before its in-point uses earlier source frames (handles).
  assert.equal(early.layers[1].sourceFrame, 35);
  // A true cross dissolve: A fades out as B fades in, drawn additively.
  assert.equal(early.additive, true);
  assert.ok(Math.abs(early.layers[0].alpha + early.layers[1].alpha - 1) < 1e-9);
  assert.ok(early.layers[0].alpha > 0.9);
  const late = trackFrameAt(p, v, 34);
  assert.ok(late.layers[1].alpha > 0.9);
  assert.ok(late.layers[0].alpha < 0.1);
  // A past its end keeps playing into its handles.
  assert.equal(late.layers[0].sourceFrame, 34);
});

test('dip to black fades out, then in', () => {
  let p = setup();
  const v = p.tracks[0];
  p = addClip(p, clip('a', v.id, 0, 30));
  p = addClip(p, { ...clip('b', v.id, 30, 30), transitionIn: { type: 'dipBlack', duration: 10 } });
  const out = trackFrameAt(p, v, 29);
  assert.equal(out.layers[0].clip.id, 'a');
  assert.equal(out.overlay?.color, 'black');
  assert.ok(out.overlay!.alpha > 0.8);
  const inn = trackFrameAt(p, v, 30);
  assert.equal(inn.layers[0].clip.id, 'b');
  assert.ok(inn.overlay!.alpha > 0.8);
  assert.equal(trackFrameAt(p, v, 35).overlay, undefined);
});

test('transition with no clip before it fades in from nothing', () => {
  let p = setup();
  const v = p.tracks[0];
  p = addClip(p, { ...clip('b', v.id, 10, 30), transitionIn: { type: 'dissolve', duration: 10 } });
  assert.deepEqual(transitionWindow(p, p.clips[0]), { start: 10, end: 20 });
  assert.ok(trackFrameAt(p, v, 10).layers[0].alpha < 0.1);
});

test('hidden tracks are skipped, order is bottom-up', () => {
  let p = setup();
  p = addTrack(p, 'video');
  const [v2, v1] = p.tracks;
  assert.deepEqual(videoTracksBottomUp(p).map((t) => t.id), [v1.id, v2.id]);
  p = updateTrack(p, v2.id, { hidden: true });
  assert.deepEqual(videoTracksBottomUp(p).map((t) => t.id), [v1.id]);
});

test('audio segments respect mute and transitions', () => {
  let p = setup();
  const v = p.tracks[0];
  p = addClip(p, clip('a', v.id, 0, 30));
  p = addClip(p, { ...clip('b', v.id, 30, 30), transitionIn: { type: 'dissolve', duration: 10 } });
  const segs = audioSegments(p);
  assert.equal(segs.length, 2);
  assert.equal(segs.find((s) => s.clip.id === 'a')!.fadeOut, 5);
  assert.equal(segs.find((s) => s.clip.id === 'b')!.fadeIn, 5);
  p = updateTrack(p, v.id, { muted: true });
  assert.equal(audioSegments(p).length, 0);
});

test('out transition fades a clip with nothing after it', async () => {
  let p = setup();
  const v = p.tracks[0];
  p = addClip(p, { ...clip('a', v.id, 0, 30), transitionOut: { type: 'dipBlack', duration: 10 } });
  const { outTransitionWindow } = await import('../../src/core/compose.ts');
  assert.deepEqual(outTransitionWindow(p, p.clips[0]), { start: 20, end: 30 });
  assert.equal(trackFrameAt(p, v, 19).overlay, undefined);
  assert.ok(trackFrameAt(p, v, 29).overlay!.alpha > 0.9);
  // Audio fades out over the same frames.
  assert.equal(audioSegments(p)[0].fadeOut, 10);
  // A clip placed right after takes over the cut: the out-transition stops applying.
  p = addClip(p, clip('b', v.id, 30, 30));
  assert.equal(outTransitionWindow(p, p.clips[0]), undefined);
});

test('edge transitions: a clip end touching the next clip is that cut', async () => {
  const t = await import('../../src/core/timeline.ts');
  let p = setup();
  const v = p.tracks[0];
  p = addClip(p, clip('a', v.id, 0, 30));
  p = addClip(p, clip('b', v.id, 30, 20));
  assert.deepEqual(t.transitionOwner(p, 'a', 'out'), { clipId: 'b', edge: 'in' });
  p = t.setEdgeTransition(p, 'a', 'out', { type: 'dissolve', duration: 500 });
  // Stored on b, and clamped to fit both clips.
  assert.equal(p.clips.find((c) => c.id === 'b')!.transitionIn!.duration, 40);
  assert.equal(p.clips.find((c) => c.id === 'a')!.transitionOut, undefined);
  // A free end stores its own out-transition, clamped to the clip.
  p = t.setEdgeTransition(p, 'b', 'out', { type: 'dipWhite', duration: 500 });
  assert.equal(p.clips.find((c) => c.id === 'b')!.transitionOut!.duration, 20);
  p = t.setEdgeTransition(p, 'b', 'out', undefined);
  assert.equal(p.clips.find((c) => c.id === 'b')!.transitionOut, undefined);
});
