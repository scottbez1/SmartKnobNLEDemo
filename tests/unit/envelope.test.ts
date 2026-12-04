import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addPoint, evalEnvelope, movePoint, removePoint, rescalePoints, withGainEnvelope, dbToGain } from '../../src/core/envelope.ts';
import { PARAM_BY_ID, paramValue, withParam } from '../../src/core/params.ts';
import { changeFrameRate, emptyProject, addClip } from '../../src/core/timeline.ts';
import type { MediaClip } from '../../src/core/types.ts';

test('envelope evaluation is flat outside the points and linear between', () => {
  const pts = [
    { t: 10, v: 0 },
    { t: 20, v: -20 },
  ];
  assert.equal(evalEnvelope(undefined, 5, 3), 3);
  assert.equal(evalEnvelope(pts, 0), 0);
  assert.equal(evalEnvelope(pts, 15), -10);
  assert.equal(evalEnvelope(pts, 99), -20);
});

test('adding, moving and removing points keeps them ordered', () => {
  let pts = addPoint(undefined, 20, -6);
  pts = addPoint(pts, 5.4, 0);
  assert.deepEqual(pts.map((p) => p.t), [5, 20]);
  pts = addPoint(pts, 20, -3); // replaces
  assert.equal(pts.length, 2);
  assert.equal(pts[1].v, -3);
  pts = movePoint(pts, 0, 50, 1); // can't pass its neighbour
  assert.equal(pts[0].t, 19);
  assert.deepEqual(removePoint(pts, 0).map((p) => p.t), [20]);
});

test('dB to gain', () => {
  assert.equal(dbToGain(0), 1);
  assert.ok(Math.abs(dbToGain(-6) - 0.501) < 0.001);
  assert.equal(dbToGain(-60), 0);
});

test('params: defaults are not stored; values are clamped', () => {
  const c: MediaClip = { id: 'a', kind: 'media', mediaId: 'm', trackId: 't', start: 0, duration: 10, sourceIn: 0 };
  assert.equal(paramValue(c, 'opacity'), 100);
  const c2 = withParam(c, 'zoomX', 1000);
  assert.equal(c2.attrs?.zoomX, PARAM_BY_ID.zoomX.max);
  const c3 = withParam(c2, 'zoomX', 100);
  assert.equal(c3.attrs, undefined);
  assert.equal(withGainEnvelope(c, []).envelopes, undefined);
});

test('keyframes keep their time when the frame rate changes', () => {
  let p = emptyProject(30);
  p = {
    ...p,
    media: { m: { id: 'm', name: 'm', mimeType: 'audio/wav', durationFrames: 300, durationSec: 10, hasVideo: false, hasAudio: true, source: { type: 'file' } } },
  };
  const a1 = p.tracks[1].id;
  p = addClip(p, {
    id: 'a', kind: 'media', mediaId: 'm', trackId: a1, start: 0, duration: 300, sourceIn: 0,
    envelopes: { gain: [{ t: 30, v: 0 }, { t: 60, v: -12 }] },
  });
  const q = changeFrameRate(p, 24);
  assert.deepEqual((q.clips[0] as MediaClip).envelopes!.gain!.map((x) => x.t), [24, 48]);
  assert.deepEqual(rescalePoints([{ t: 1, v: 1 }, { t: 2, v: 2 }], 0.1), [{ t: 0, v: 2 }]);
});

test('every attribute can be keyframed; volume keyframes are offsets, the rest are values', async () => {
  const { paramAt, clipTimeAt, isKeyed } = await import('../../src/core/params.ts');
  const { withEnvelope } = await import('../../src/core/envelope.ts');
  let c: MediaClip = { id: 'a', kind: 'media', mediaId: 'm', trackId: 't', start: 100, duration: 50, sourceIn: 20, attrs: { gain: -6, zoomX: 80 } };
  assert.equal(paramAt(c, 'zoomX', 30), 80); // static
  c = withEnvelope(c, 'zoomX', [{ t: 20, v: 100 }, { t: 40, v: 200 }]) as MediaClip;
  assert.ok(isKeyed(c, 'zoomX'));
  assert.equal(paramAt(c, 'zoomX', clipTimeAt(c, 110)), 150); // keyframes replace the static 80
  c = withEnvelope(c, 'gain', [{ t: 20, v: 0 }, { t: 40, v: -10 }]) as MediaClip;
  assert.equal(paramAt(c, 'gain', 30), -11); // -6 static + -5 offset
  c = withEnvelope(c, 'zoomX', []) as MediaClip;
  assert.equal(c.envelopes?.zoomX, undefined);
});

test('title keyframes are in frames from the clip start, and survive a frame-rate change', async () => {
  const { clipTimeAt } = await import('../../src/core/params.ts');
  let p = emptyProject(30);
  const v1 = p.tracks[0].id;
  p = addClip(p, { id: 't', kind: 'text', text: 'Hi', trackId: v1, start: 60, duration: 90, envelopes: { opacity: [{ t: 0, v: 0 }, { t: 30, v: 100 }] } });
  assert.equal(clipTimeAt(p.clips[0], 75), 15);
  const q = changeFrameRate(p, 24);
  assert.deepEqual(q.clips[0].envelopes!.opacity!.map((x) => x.t), [0, 24]);
});

test('crop attributes: picture-only, 0–100%, keyframable', async () => {
  const { PARAM_BY_ID, paramsFor, paramAt } = await import('../../src/core/params.ts');
  const { withEnvelope } = await import('../../src/core/envelope.ts');
  const ids = ['cropLeft', 'cropTop', 'cropRight', 'cropBottom'] as const;
  for (const id of ids) {
    assert.equal(PARAM_BY_ID[id].appliesTo, 'picture');
    assert.equal(PARAM_BY_ID[id].default, 0);
  }
  assert.ok(ids.every((id) => paramsFor('video').some((d) => d.id === id)));
  assert.ok(!paramsFor('audio').some((d) => d.id === 'cropLeft'));
  let c: MediaClip = { id: 'a', kind: 'media', mediaId: 'm', trackId: 't', start: 0, duration: 48, sourceIn: 0 };
  assert.equal(withParam(c, 'cropTop', 150).attrs?.cropTop, 100);
  c = withEnvelope(c, 'cropLeft', [{ t: 0, v: 0 }, { t: 24, v: 40 }]) as MediaClip;
  assert.equal(paramAt(c, 'cropLeft', 12), 20);
});
