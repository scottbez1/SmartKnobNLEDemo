import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_TITLE_STYLE, TITLE_PRESETS, titleFontCss, titleStyle, withTitleStyle } from '../../src/core/titleStyle.ts';
import type { TextClip } from '../../src/core/types.ts';

const title: TextClip = { id: 't', kind: 'text', text: 'Hi', trackId: 'v', start: 0, duration: 24 };

test('titles without a style use the defaults', () => {
  assert.deepEqual(titleStyle(title), DEFAULT_TITLE_STYLE);
});

test('withTitleStyle stores only what differs from the default', () => {
  const a = withTitleStyle(title, { size: 12, color: '#ff0000' }) as TextClip;
  assert.deepEqual(a.style, { size: 12, color: '#ff0000' });
  assert.equal(titleStyle(a).size, 12);
  assert.equal(titleStyle(a).font, 'sans');
  // Setting a field back to its default removes it, and an empty style goes away.
  const b = withTitleStyle(withTitleStyle(a, { size: DEFAULT_TITLE_STYLE.size }), { color: '#ffffff' }) as TextClip;
  assert.equal(b.style, undefined);
});

test('withTitleStyle leaves media clips alone', () => {
  const m = { id: 'm', kind: 'media', mediaId: 'x', sourceIn: 0, trackId: 'v', start: 0, duration: 10 } as const;
  assert.equal(withTitleStyle(m, { size: 20 }), m);
});

test('presets have unique ids and only valid fields', () => {
  assert.equal(new Set(TITLE_PRESETS.map((p) => p.id)).size, TITLE_PRESETS.length);
  for (const p of TITLE_PRESETS) for (const k of Object.keys(p.style)) assert.ok(k in DEFAULT_TITLE_STYLE, `${p.id}.${k}`);
});

test('font shorthand includes style, weight, size and family', () => {
  const s = { ...DEFAULT_TITLE_STYLE, font: 'serif' as const, italic: true, bold: false };
  assert.match(titleFontCss(s, 50), /^italic 400 50px "Playfair Display"/);
});
