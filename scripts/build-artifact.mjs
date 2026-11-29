// Turns the Vite build in dist/ into one self-contained HTML page for
// publishing as a Claude artifact (scripts and styles inlined).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const dist = 'dist';
const out = process.argv[2] ?? join('artifact', 'smartknob-nle.html');
const html = readFileSync(join(dist, 'index.html'), 'utf8');

const js = [...html.matchAll(/<script type="module"[^>]*src="([^"]+)"/g)].map((m) => m[1]);
const css = [...html.matchAll(/<link rel="stylesheet"[^>]*href="(\.\/[^"]+)"/g)].map((m) => m[1]);
if (js.length !== 1) throw new Error(`Expected one module script, found ${js.length}`);

const read = (p) => readFileSync(join(dist, p), 'utf8');
const escapeScript = (s) => s.replace(/<\/script/gi, '<\\/script');

const page = `<title>SmartKnob NLE</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500;600;700&family=JetBrains+Mono:wght@500&display=swap">
<style>${css.map(read).join('\n')}</style>
<div id="root"></div>
<script type="module">${escapeScript(read(js[0]))}</script>
`;
mkdirSync(join(out, '..'), { recursive: true });
writeFileSync(out, page);
console.log(`Wrote ${out} (${(page.length / 1024).toFixed(0)} KB)`);
