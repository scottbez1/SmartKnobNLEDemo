import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FULL, clampRect, focusAt, regionForZoom, zoomFor, zoomViewport } from '../../src/core/focus.ts';
import { trackFrameAt } from '../../src/core/compose.ts';
import { addClip, changeFrameRate, emptyProject } from '../../src/core/timeline.ts';
import type { FocusClip, FrameRect, Project } from '../../src/core/types.ts';

const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;
const inside = (r: FrameRect) => r.x >= -1e-9 && r.y >= -1e-9 && r.x + r.w <= 1 + 1e-9 && r.y + r.h <= 1 + 1e-9;
const contains = (outer: FrameRect, inner: FrameRect) =>
  inner.x >= outer.x - 1e-9 &&
  inner.y >= outer.y - 1e-9 &&
  inner.x + inner.w <= outer.x + outer.w + 1e-9 &&
  inner.y + inner.h <= outer.y + outer.h + 1e-9;

test('zoom fits the whole area, centered when it can be', () => {
  const r = { x: 0.3, y: 0.3, w: 0.4, h: 0.2 };
  assert.ok(near(zoomFor(r), 2.5));
  const v = zoomViewport(r);
  assert.ok(near(v.w, 0.4) && near(v.h, 0.4));
  assert.ok(near(v.x + v.w / 2, 0.5) && near(v.y + v.h / 2, 0.4));
  assert.ok(contains(v, r));
});

test('near an edge or corner the view slides inside the frame and still shows the whole area', () => {
  for (const r of [
    { x: 0.9, y: 0.4, w: 0.1, h: 0.1 }, // right edge
    { x: 0, y: 0, w: 0.15, h: 0.15 }, // top-left corner
    { x: 0.8, y: 0.85, w: 0.2, h: 0.15 }, // bottom-right corner
    { x: 0.45, y: 0.9, w: 0.3, h: 0.1 }, // bottom edge, wide
  ]) {
    const v = zoomViewport(r);
    assert.ok(inside(v), `view stays in frame for ${JSON.stringify(r)}`);
    assert.ok(contains(v, r), `area stays in view for ${JSON.stringify(r)}`);
  }
  // Right at the corner, the view hugs the corner.
  const v = zoomViewport({ x: 0.9, y: 0.9, w: 0.1, h: 0.1 });
  assert.ok(near(v.x + v.w, 1) && near(v.y + v.h, 1));
});

test('zoom is limited to 8×; helpers keep areas in frame', () => {
  assert.equal(zoomFor({ x: 0.5, y: 0.5, w: 0.01, h: 0.01 }), 8);
  assert.deepEqual(clampRect({ x: 0.95, y: -0.2, w: 0.3, h: 0.3 }), { x: 0.7, y: 0, w: 0.3, h: 0.3 });
  const z = regionForZoom({ x: 0.9, y: 0.9, w: 0.1, h: 0.1 }, 2);
  assert.ok(inside(z) && near(z.w, 0.5));
});

function setup(clips: Partial<FocusClip>[]): { p: Project; track: Project['tracks'][0] } {
  let p = emptyProject(24);
  const track = p.tracks[0];
  for (const c of clips) {
    p = addClip(p, {
      id: c.id ?? 'f', kind: 'focus', trackId: track.id, start: 0, duration: 48, ease: 12, dim: 0.6, mode: 'zoom',
      region: { x: 0.75, y: 0.75, w: 0.25, h: 0.25 }, ...c,
    } as FocusClip);
  }
  return { p, track };
}

test('eases in from the full frame and out back to it', () => {
  const { p, track } = setup([{}]);
  const at = (f: number) => focusAt(p, track, f)!.viewport;
  assert.ok(at(0).w > 0.9); // starts almost full frame
  assert.ok(near(at(24).w, 0.25)); // fully zoomed in the middle
  assert.ok(at(47).w > 0.9); // eases back out
  for (let f = 0; f < 48; f++) assert.ok(inside(at(f)), `inside the frame at ${f}`);
  assert.equal(focusAt(p, track, 48), undefined);
  // A focus track draws nothing itself.
  assert.deepEqual(trackFrameAt(p, track, 24).layers, []);
});

test('back-to-back focus clips pan directly from one area to the next', () => {
  const { p, track } = setup([
    { id: 'a', start: 0, duration: 48, region: { x: 0, y: 0, w: 0.25, h: 0.25 } },
    { id: 'b', start: 48, duration: 48, region: { x: 0.75, y: 0.75, w: 0.25, h: 0.25 } },
  ]);
  // 'a' does not zoom back out at its end...
  assert.ok(near(focusAt(p, track, 47)!.viewport.w, 0.25));
  // ...and 'b' starts from 'a's view, not the full frame.
  const v = focusAt(p, track, 48)!.viewport;
  assert.ok(v.w < 0.3 && v.x < 0.1);
  assert.ok(near(focusAt(p, track, 70)!.viewport.x, 0.75));
});

test('spotlight dims around the area without zooming, fading in and out', () => {
  const { p, track } = setup([{ mode: 'spotlight', dim: 0.6 }]);
  const mid = focusAt(p, track, 24)!;
  assert.deepEqual(mid.viewport, FULL);
  assert.ok(near(mid.spotlight!.dim, 0.6));
  assert.ok(focusAt(p, track, 0)!.spotlight!.dim < 0.1);
  const both = setup([{ mode: 'both' }]);
  const f = focusAt(both.p, both.track, 24)!;
  assert.ok(f.viewport.w < 1 && f.spotlight);
});

test('ease length follows a frame-rate change', () => {
  const { p } = setup([{ ease: 12 }]);
  const q = changeFrameRate(p, 30);
  assert.equal((q.clips[0] as FocusClip).ease, 15);
});
