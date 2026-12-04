// Draws titles: word wrap, placement, background, shadow and outline.

import { titleFontCss, titleStyle } from '../core/titleStyle.ts';
import type { TextClip, TitleStyle } from '../core/types.ts';

type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** Title-safe margin, as a fraction of the frame size. */
const SAFE = 0.075;
const LINE_HEIGHT = 1.2;

const fontLoads = new Map<string, Promise<unknown>>();

/**
 * Wait until the web fonts these titles use have loaded, so the first frame
 * (and every exported frame) draws in the right font. Each font is waited on
 * once; if it can't load (offline), titles fall back to the next font in its list.
 */
export async function loadTitleFonts(clips: TextClip[]): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;
  const waits: Promise<unknown>[] = [];
  for (const c of clips) {
    const font = titleFontCss(titleStyle(c), 40);
    let p = fontLoads.get(font);
    if (!p) {
      p = document.fonts.load(font, c.text || 'A').catch(() => []);
      fontLoads.set(font, p);
    }
    waits.push(p);
  }
  await Promise.all(waits);
}

/** Split text into lines that fit `maxW`, keeping the author's line breaks. */
function wrap(ctx: Ctx2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    const words = para.split(/ +/);
    let line = '';
    for (const w of words) {
      const next = line ? `${line} ${w}` : w;
      if (line && ctx.measureText(next).width > maxW) {
        out.push(line);
        line = w;
      } else line = next;
    }
    out.push(line);
  }
  return out;
}

function rgba(hex: string, opacityPct: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255} / ${Math.max(0, Math.min(100, opacityPct)) / 100})`;
}

function rect(ctx: Ctx2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

export function drawTitle(ctx: Ctx2D, clip: TextClip, W: number, H: number): void {
  if (!clip.text.trim()) return;
  const s: TitleStyle = titleStyle(clip);
  const size = Math.max(1, (H * s.size) / 100);
  ctx.font = titleFontCss(s, size);
  const spacing = (s.tracking / 100) * size;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  // Background padding grows the block, so keep it inside the frame too.
  const padX = s.background === 'none' ? 0 : size * 0.35;
  const padY = s.background === 'none' ? 0 : size * 0.12;
  const marginX = W * SAFE;
  const marginY = H * SAFE;
  const lines = wrap(ctx, clip.text, Math.max(size, W - 2 * marginX - 2 * padX));
  // letterSpacing also adds space after the last letter; leave it out.
  const widths = lines.map((l) => Math.max(0, ctx.measureText(l).width - (l ? spacing : 0)));
  const lineH = size * LINE_HEIGHT;
  const blockW = Math.max(...widths);
  const blockH = lines.length * lineH;

  const left =
    s.anchorX === 'left' ? marginX + padX : s.anchorX === 'right' ? W - marginX - padX - blockW : (W - blockW) / 2;
  const top =
    s.anchorY === 'top' ? marginY + padY : s.anchorY === 'bottom' ? H - marginY - padY - blockH : (H - blockH) / 2;
  const lineX = (i: number) =>
    s.align === 'left' ? left : s.align === 'right' ? left + blockW - widths[i] : left + (blockW - widths[i]) / 2;
  const lineY = (i: number) => top + (i + 0.5) * lineH;

  if (s.background !== 'none') {
    ctx.fillStyle = rgba(s.backgroundColor, s.backgroundOpacity);
    const r = size * 0.12;
    if (s.background === 'box') rect(ctx, left - padX, top - padY, blockW + 2 * padX, blockH + 2 * padY, r);
    else
      lines.forEach((l, i) => {
        if (l) rect(ctx, lineX(i) - padX, top + i * lineH - padY / 2, widths[i] + 2 * padX, lineH + padY, r);
      });
  }

  if (s.shadow) {
    ctx.shadowColor = rgba(s.shadowColor, s.shadowOpacity);
    ctx.shadowBlur = (s.shadowBlur / 100) * size;
    ctx.shadowOffsetX = ctx.shadowOffsetY = (s.shadowDistance / 100) * size;
  }
  if (s.outline) {
    // The stroke is centered on the glyph edge and the fill covers its inner
    // half, so draw it twice as wide as the visible outline.
    ctx.lineWidth = (s.outlineWidth / 100) * size * 2;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = s.outlineColor;
    lines.forEach((l, i) => ctx.strokeText(l, lineX(i), lineY(i)));
    // One shadow is enough (under the outline).
    ctx.shadowColor = 'transparent';
  }
  ctx.fillStyle = s.color;
  lines.forEach((l, i) => ctx.fillText(l, lineX(i), lineY(i)));
  ctx.shadowColor = 'transparent';
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
}
