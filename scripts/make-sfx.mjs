// Synthesizes the demo's sound effects as 48 kHz 16-bit mono WAV files.
// Generated from scratch here, so they're free to use (CC0).
//   node scripts/make-sfx.mjs
import { mkdirSync, writeFileSync } from 'node:fs';

const RATE = 48000;
const out = 'public/demo/sfx';
mkdirSync(out, { recursive: true });

// Deterministic noise so the files don't change between runs.
let seed = 12345;
const rand = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1;

function wav(name, seconds, fn) {
  const n = Math.round(seconds * RATE);
  const data = new Float32Array(n);
  for (let i = 0; i < n; i++) data[i] = fn(i / RATE, i);
  // Normalize to -1 dBFS.
  let peak = 0;
  for (const v of data) peak = Math.max(peak, Math.abs(v));
  const k = peak > 0 ? 0.89 / peak : 1;
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + n * 2, 4);
  buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(RATE, 24);
  buf.writeUInt32LE(RATE * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, data[i] * k)) * 32767), 44 + i * 2);
  writeFileSync(`${out}/${name}.wav`, buf);
  console.log(`${out}/${name}.wav  ${seconds}s  ${(buf.length / 1024).toFixed(0)} KB`);
}

/** One-pole low-pass and band-pass helpers with a time-varying cutoff. */
function bandpassNoise(fc) {
  let lp1 = 0, lp2 = 0;
  return (t) => {
    const x = rand();
    const a = 1 - Math.exp((-2 * Math.PI * fc(t)) / RATE);
    lp1 += a * (x - lp1);
    lp2 += a * 0.5 * (lp1 - lp2);
    return lp1 - lp2;
  };
}

// Whoosh: band-passed noise sweeping up then down, swelling and fading.
{
  const nz = bandpassNoise((t) => 300 + 2600 * Math.sin(Math.PI * Math.min(1, t / 0.9)));
  wav('whoosh', 0.9, (t) => nz(t) * Math.sin(Math.PI * Math.min(1, t / 0.9)) ** 2);
}

// Pop: a quick sine pitch drop with a click.
wav('pop', 0.18, (t) => {
  const f = 180 + 700 * Math.exp(-t * 40);
  return Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 28) + (t < 0.002 ? rand() * 0.6 : 0);
});

// Chime: a few bell-like partials with long decays.
wav('chime', 2.2, (t) => {
  const partials = [
    [880, 1, 2.2],
    [1760 * 1.002, 0.45, 3.2],
    [2637, 0.25, 4.5],
    [3520 * 1.004, 0.12, 6],
  ];
  const attack = Math.min(1, t / 0.004);
  return attack * partials.reduce((s, [f, a, d]) => s + a * Math.sin(2 * Math.PI * f * t) * Math.exp(-t * d), 0);
});

// Thud: a low sine drop with a short noise burst.
{
  const nz = bandpassNoise(() => 400);
  wav('thud', 0.6, (t) => {
    const f = 48 + 90 * Math.exp(-t * 18);
    return Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 7) + nz(t) * Math.exp(-t * 40) * 0.8;
  });
}
