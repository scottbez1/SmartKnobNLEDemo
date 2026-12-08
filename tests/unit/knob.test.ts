import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { PB } from '../../src/smartknob/proto/smartknob.js';
import { encodePacket, PacketReader } from '../../src/smartknob/framing.ts';
import { SmartKnobClient, type SmartKnobConfig } from '../../src/smartknob/client.ts';
import { KnobController, type KnobContext } from '../../src/smartknob/controller.ts';

function fromKnob(msg: PB.IFromSmartKnob): Uint8Array {
  return encodePacket(PB.FromSmartKnob.encode({ protocolVersion: 1, ...msg }).finish());
}

function decodeSent(bytes: Uint8Array[]): PB.ToSmartknob[] {
  const r = new PacketReader();
  return bytes.flatMap((b) => r.push(b)).map((p) => PB.ToSmartknob.decode(p));
}

test('client sends framed configs, retries until acked, and decodes state', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const states: PB.ISmartKnobState[] = [];
    const sent: Uint8Array[] = [];
    const c = new SmartKnobClient({ onState: (s) => states.push(s) });
    c.setWriter((b) => sent.push(b));
    c.sendConfig({ text: 'hello', maxPosition: 5 });
    c.sendConfig({ text: 'second' });
    let msgs = decodeSent(sent);
    assert.equal(msgs.length, 1, 'one message in flight at a time');
    assert.equal(msgs[0].protocolVersion, 1);
    assert.equal(msgs[0].smartknobConfig?.text, 'hello');

    mock.timers.tick(250);
    msgs = decodeSent(sent);
    assert.equal(msgs.length, 2, 'retried after 250 ms');
    assert.equal(msgs[1].nonce, msgs[0].nonce);

    c.receive(fromKnob({ ack: { nonce: msgs[0].nonce } }));
    msgs = decodeSent(sent);
    assert.equal(msgs.length, 3);
    assert.equal(msgs[2].smartknobConfig?.text, 'second');
    assert.equal(msgs[2].nonce, (msgs[0].nonce + 1) >>> 0);

    // Wrong-nonce acks are ignored; state is delivered.
    c.receive(fromKnob({ ack: { nonce: 12345 } }));
    c.receive(fromKnob({ smartknobState: { currentPosition: 7, subPositionUnit: 0.25, pressNonce: 3 } }));
    assert.equal(states.length, 1);
    assert.equal(states[0].currentPosition, 7);
    // Wrong protocol version is dropped.
    c.receive(encodePacket(PB.FromSmartKnob.encode({ protocolVersion: 2, smartknobState: {} }).finish()));
    assert.equal(states.length, 1);
    c.dispose();
  } finally {
    mock.timers.reset();
  }
});

test('client flushes the queue when it grows past 10', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const sent: Uint8Array[] = [];
    const c = new SmartKnobClient({ onState: () => {} });
    c.setWriter((b) => sent.push(b));
    for (let i = 0; i < 12; i++) c.sendConfig({ text: `c${i}` });
    assert.equal(c.stats.dropped, 11);
    c.dispose();
  } finally {
    mock.timers.reset();
  }
});

function harness(ctxOverrides: Partial<KnobContext> = {}) {
  const configs: SmartKnobConfig[] = [];
  const seeks: number[] = [];
  const speeds: number[] = [];
  const ctx: KnobContext = {
    totalFrames: 300,
    playhead: 0,
    zoom: 2,
    editFrames: [0, 30, 100, 180, 300],
    playing: false,
    speed: 0,
    ...ctxOverrides,
  };
  const k = new KnobController((c) => configs.push(c), {
    seek: (f) => {
      seeks.push(f);
      ctx.playhead = f;
    },
    shuttle: (s) => speeds.push(s),
  });
  const last = () => configs[configs.length - 1];
  let lastPress = 0;
  const state = (pos: number, sub = 0, press = lastPress, text = last().text!) => {
    lastPress = press;
    k.onState({ currentPosition: pos, subPositionUnit: sub, pressNonce: press, config: { text } }, ctx);
  };
  return { k, ctx, configs, seeks, speeds, last, state };
}

test('scroll mode config matches the spec', () => {
  const h = harness();
  h.k.start(h.ctx);
  const c = h.last();
  assert.equal(c.text, 'SKDEMO_Scroll');
  assert.equal(c.maxPosition, Math.round((299 * 2) / 5));
  assert.equal(c.detentStrengthUnit, 3);
  assert.equal(c.snapPoint, 0.7);
  assert.equal(c.ledHue, 0);
  assert.ok(Math.abs(c.positionWidthRadians! - (8 * Math.PI) / 180) < 1e-9);
  // 5 nearest edit points, with the timeline end mapped to the last frame.
  assert.deepEqual(c.detentPositions, [0, 12, 40, 72, 120]);
});

test('scroll mode seeks, lands on exact edit frames at detents, and ignores repeats', () => {
  const h = harness();
  h.k.start(h.ctx);
  h.state(0, 0, 5); // baseline press nonce
  h.state(10, 0.3);
  assert.equal(h.seeks.at(-1), Math.trunc(((10 + 0.3) * 5) / 2));
  h.state(40, 0); // detent for frame 100
  assert.equal(h.seeks.at(-1), 100);
  const n = h.seeks.length;
  h.state(40, 0); // periodic repeat
  assert.equal(h.seeks.length, n);
});

test('press cycles Scroll → Frames → Speed → Scroll; first nonce is a baseline', () => {
  const h = harness();
  h.k.start(h.ctx);
  h.state(0, 0, 9);
  assert.equal(h.k.mode, 'scroll');
  h.state(0, 0, 10);
  assert.equal(h.k.mode, 'frames');
  assert.equal(h.last().text, 'SKDEMO_Frames');
  assert.equal(h.last().ledHue, 85);
  assert.equal(h.last().maxPosition, 299);
  h.state(0, 0, 11, 'SKDEMO_Frames');
  assert.equal(h.k.mode, 'speed');
  assert.equal(h.last().snapPointBias, 0.4);
  h.state(0, 0, 12, 'SKDEMO_Speed');
  assert.equal(h.k.mode, 'scroll');
});

test('states from the previous mode are ignored', () => {
  const h = harness();
  h.k.start(h.ctx);
  h.state(0, 0, 1);
  h.state(0, 0, 2); // → frames
  const before = h.seeks.length;
  h.state(50, 0, 2, 'SKDEMO_Scroll');
  assert.equal(h.seeks.length, before);
  h.state(50, 0, 2, 'SKDEMO_Frames');
  assert.equal(h.seeks.at(-1), 50);
});

test('speed mode shuttles and closes bounds at the ends', () => {
  const h = harness();
  h.k.start(h.ctx);
  h.state(0, 0, 1);
  h.state(0, 0, 2);
  h.state(0, 0, 3, 'SKDEMO_Frames'); // → speed at frame 0
  assert.equal(h.last().minPosition, 0, 'cannot reverse from the start');
  assert.equal(h.last().maxPosition, 6);
  h.state(2, 0, 3, 'SKDEMO_Speed');
  assert.equal(h.speeds.at(-1), 2);
  h.ctx.playhead = 299;
  h.k.update(h.ctx);
  assert.equal(h.last().maxPosition, 0, 'cannot go forward from the end');
  assert.equal(h.last().minPosition, -6);
});

test('zoom changes and UI seeks re-send position with a new nonce', () => {
  const h = harness();
  h.k.start(h.ctx);
  const n0 = h.last().positionNonce!;
  h.ctx.zoom = 4;
  h.k.update(h.ctx);
  assert.equal(h.last().positionNonce, (n0 + 1) % 256);
  assert.equal(h.last().maxPosition, Math.round((299 * 4) / 5));
  h.ctx.playhead = 150;
  h.k.update(h.ctx);
  assert.equal(h.last().positionNonce, (n0 + 2) % 256);
  assert.equal(h.last().position, Math.round((150 * 4) / 5));
  // Nothing changed: nothing re-sent.
  const count = h.configs.length;
  h.k.update(h.ctx);
  assert.equal(h.configs.length, count);
});

test('Frames mode detent width follows zoom', async () => {
  const { frameDetentDegrees } = await import('../../src/smartknob/modes.ts');
  assert.equal(frameDetentDegrees(3), 1.8);
  assert.equal(frameDetentDegrees(0.1), 1.2); // floor
  assert.equal(frameDetentDegrees(100), 15); // ceiling
  const h = harness({ zoom: 3 });
  h.k.start(h.ctx);
  h.state(0, 0, 1);
  h.state(0, 0, 2); // → frames
  const w0 = h.last().positionWidthRadians!;
  assert.ok(Math.abs(w0 - (1.8 * Math.PI) / 180) < 1e-9);
  const n0 = h.last().positionNonce!;
  h.ctx.zoom = 12;
  h.k.update(h.ctx);
  assert.ok(Math.abs(h.last().positionWidthRadians! - (7.2 * Math.PI) / 180) < 1e-9);
  assert.equal(h.last().positionNonce, (n0 + 1) % 256);
});

test('playback started in the editor puts the knob in Speed mode at that speed', async () => {
  const { knobForSpeed, speedFromKnob } = await import('../../src/smartknob/modes.ts');
  for (const s of [1, 2, 4, 8, -1, -2, -4]) assert.equal(speedFromKnob(knobForSpeed(s), 0), s);
  const h = harness({ playhead: 50 });
  h.k.start(h.ctx);
  assert.equal(h.k.mode, 'scroll');
  // Play at 1×: Speed mode, one detent forward, and playback isn't touched.
  Object.assign(h.ctx, { playing: true, speed: 1 });
  h.k.update(h.ctx);
  assert.equal(h.k.mode, 'speed');
  assert.equal(h.last().text, 'SKDEMO_Speed');
  assert.equal(h.last().position, 1);
  assert.deepEqual(h.speeds, []);
  // The knob reports that position back: still 1×, nothing changes.
  h.state(1, 0);
  assert.deepEqual(h.speeds, []);
  // L again (2×): the knob follows.
  h.ctx.speed = 2;
  h.k.update(h.ctx);
  assert.equal(h.last().position, 2);
  // Turning the knob still shuttles; that is not mistaken for an editor change.
  h.state(3, 0);
  assert.deepEqual(h.speeds, [4]);
  h.ctx.speed = 4;
  const n = h.configs.length;
  h.k.update(h.ctx);
  assert.equal(h.configs.slice(n).some((c) => c.position === 0), false);
  // Stopped in the editor: the knob goes back to the middle.
  Object.assign(h.ctx, { playing: false, speed: 0 });
  h.k.update(h.ctx);
  assert.equal(h.k.mode, 'speed');
  assert.equal(h.last().position, 0);
});
