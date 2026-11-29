import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PacketReader, cobsDecode, cobsEncode, crc32, encodePacket } from '../../src/smartknob/framing.ts';
import {
  detentFrame,
  modeFromText,
  nearestDetents,
  nextMode,
  scrollMaxPosition,
  speedBounds,
  speedFromKnob,
} from '../../src/smartknob/modes.ts';

test('crc32 matches the standard check value', () => {
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
});

test('COBS round-trips, including long runs and zeros', () => {
  const cases = [
    [],
    [0],
    [0, 0],
    [1, 2, 0, 3],
    Array.from({ length: 254 }, (_, i) => i + 1),
    Array.from({ length: 600 }, (_, i) => i % 7),
    Array.from({ length: 300 }, () => 0x11),
  ];
  for (const c of cases) {
    const data = Uint8Array.from(c);
    const enc = cobsEncode(data);
    assert.ok(!enc.includes(0), 'encoded data has no zeros');
    assert.deepEqual(cobsDecode(enc), data);
  }
  assert.deepEqual(cobsEncode(Uint8Array.from([0x11, 0x22, 0x00, 0x33])), Uint8Array.from([3, 0x11, 0x22, 2, 0x33]));
});

test('PacketReader decodes split packets and drops bad ones', () => {
  const a = encodePacket(Uint8Array.from([8, 1, 16, 0, 0, 5]));
  const b = encodePacket(Uint8Array.from([42, 7, 1, 2, 3]));
  const bad = encodePacket(Uint8Array.from([1, 2, 3, 4, 5]));
  bad[2] ^= 0xff; // corrupt
  const tiny = encodePacket(new Uint8Array(0));
  const stream = Uint8Array.from([...a, ...bad, ...tiny, ...b]);
  const r = new PacketReader();
  const out = [...r.push(stream.subarray(0, 5)), ...r.push(stream.subarray(5))];
  assert.deepEqual(out, [Uint8Array.from([8, 1, 16, 0, 0, 5]), Uint8Array.from([42, 7, 1, 2, 3])]);
  assert.equal(r.dropped, 2);
});

test('mode cycling and text lookup', () => {
  assert.equal(nextMode('scroll'), 'frames');
  assert.equal(nextMode('speed'), 'scroll');
  assert.equal(modeFromText('SKDEMO_Speed'), 'speed');
  assert.equal(modeFromText('other'), undefined);
});

test('scroll positions and detents', () => {
  assert.equal(scrollMaxPosition(301, 2), 120);
  const edits = [0, 10, 50, 100, 200, 300];
  // zoom 1 px/frame -> 0.2 positions per frame
  assert.deepEqual(nearestDetents(edits, 20, 1), [0, 2, 10, 20, 40]);
  assert.equal(detentFrame(20, edits, 1), 100);
  assert.equal(detentFrame(21, edits, 1), undefined);
});

test('speed mapping', () => {
  assert.equal(speedFromKnob(0, 0), 0);
  assert.equal(speedFromKnob(1, 0), 1);
  assert.equal(speedFromKnob(2, 0), 2);
  assert.equal(speedFromKnob(-3, 0), -4);
  assert.equal(speedFromKnob(1, 0.05), 1); // inside dead zone
  assert.equal(speedFromKnob(1, 0.9), 2);
  assert.equal(speedFromKnob(1, 0.5), 1.4); // 2^0.5 truncated
  assert.deepEqual(speedBounds(0, 100), { min: 0, max: 6 });
  assert.deepEqual(speedBounds(99, 100), { min: -6, max: 0 });
});
