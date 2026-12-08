// Draws one composited timeline frame to a 2D canvas.

import { trackFrameAt, videoTracksBottomUp, type Layer } from '../core/compose.ts';
import type { FocusFrame } from '../core/focus.ts';
import type { ClipAttrs, Project, TextClip } from '../core/types.ts';
import { drawTitle, loadTitleFonts } from './title.ts';
import { paramAt, type ParamId } from '../core/params.ts';
import type { Drawable, MediaSourceHandle } from '../media/sources.ts';

export type MediaRegistry = Map<string, MediaSourceHandle>;

type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

interface Prepared {
  layer: Layer;
  image: Drawable | null;
}

/**
 * Render `frame` of `project`. With `exact`, waits for frame-accurate decodes
 * (export); otherwise uses the fast sequential decode path (preview).
 */
export async function renderFrame(
  ctx: Ctx2D,
  project: Project,
  frame: number,
  media: MediaRegistry,
  exact: boolean,
  /** Show this focus clip's area unzoomed (while you're choosing the area). */
  bypassFocus?: string,
): Promise<void> {
  const tracks = videoTracksBottomUp(project).map((t) => trackFrameAt(project, t, frame));

  // Fetch every image first so drawing happens in one synchronous pass.
  const titles = tracks.flatMap((tf) => tf.layers.flatMap((l) => (l.clip.kind === 'text' ? [l.clip as TextClip] : [])));
  const fonts = titles.length ? loadTitleFonts(titles) : undefined;
  const prepared: Prepared[][] = await Promise.all(
    tracks.map((tf) =>
      Promise.all(
        tf.layers.map(async (layer): Promise<Prepared> => {
          if (layer.clip.kind !== 'media') return { layer, image: null };
          const src = media.get(layer.clip.mediaId);
          if (!src) return { layer, image: null };
          const image = await src.getFrame(layer.sourceFrame / project.fps, exact, layer.clip.id).catch(() => null);
          return { layer, image };
        }),
      ),
    ),
  );

  await fonts;

  const { width: W, height: H } = ctx.canvas;
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  tracks.forEach((tf, i) => {
    if (tf.focus) {
      // A focus clip acts on everything drawn so far (the tracks below it).
      if (tf.focus.clipId !== bypassFocus) applyFocus(ctx, tf.focus, W, H);
      return;
    }
    const overlay = tf.overlay && tf.overlay.alpha > 0 ? tf.overlay : undefined;
    if (!tf.additive && !overlay) {
      // Common case: draw straight onto the frame.
      for (const p of prepared[i]) drawLayer(ctx, p, W, H);
      return;
    }
    // Composite this track on its own layer, then put it on the frame, so a
    // transition only affects this track's picture.
    const layerCtx = scratchLayer(W, H);
    layerCtx.save();
    layerCtx.clearRect(0, 0, W, H);
    layerCtx.globalCompositeOperation = tf.additive ? 'lighter' : 'source-over';
    for (const p of prepared[i]) drawLayer(layerCtx, p, W, H);
    if (overlay) {
      // Dip: tint only where this track has picture.
      layerCtx.globalCompositeOperation = 'source-atop';
      layerCtx.globalAlpha = clamp01(overlay.alpha);
      layerCtx.fillStyle = overlay.color === 'black' ? '#000' : '#fff';
      layerCtx.fillRect(0, 0, W, H);
    }
    layerCtx.restore();
    ctx.globalAlpha = 1;
    ctx.drawImage(layerCtx.canvas, 0, 0);
  });
  ctx.restore();
}

function drawLayer(ctx: Ctx2D, { layer, image }: Prepared, W: number, H: number): void {
  // Attribute values at this frame (static values or keyframe curves).
  const c = layer.clip;
  const t = layer.sourceFrame;
  const v = (id: ParamId) => paramAt(c, id, t);
  ctx.save();
  ctx.globalAlpha = clamp01(layer.alpha * (v('opacity') / 100));
  applyTransform(ctx, { zoomX: v('zoomX'), zoomY: v('zoomY'), posX: v('posX'), posY: v('posY'), rotation: v('rotation') }, W, H);
  applyCrop(ctx, v('cropLeft'), v('cropTop'), v('cropRight'), v('cropBottom'), W, H);
  if (layer.clip.kind === 'text') drawTitle(ctx, layer.clip, W, H);
  else if (image) drawContain(ctx, image, W, H);
  ctx.restore();
}

let scratch: Ctx2D | null = null;
/** A reusable offscreen canvas for compositing one track. */
function scratchLayer(W: number, H: number): Ctx2D {
  if (!scratch || scratch.canvas.width !== W || scratch.canvas.height !== H) {
    const c =
      typeof OffscreenCanvas !== 'undefined'
        ? new OffscreenCanvas(W, H)
        : Object.assign(document.createElement('canvas'), { width: W, height: H });
    scratch = c.getContext('2d') as Ctx2D;
  }
  return scratch;
}

/** Zoom, rotate and move about the frame center (no-op for defaults). */
function applyTransform(ctx: Ctx2D, a: ClipAttrs | undefined, W: number, H: number): void {
  if (!a) return;
  const sx = (a.zoomX ?? 100) / 100;
  const sy = (a.zoomY ?? 100) / 100;
  const r = ((a.rotation ?? 0) * Math.PI) / 180;
  const dx = ((a.posX ?? 0) / 100) * W;
  const dy = ((a.posY ?? 0) / 100) * H;
  if (sx === 1 && sy === 1 && r === 0 && dx === 0 && dy === 0) return;
  ctx.translate(W / 2 + dx, H / 2 + dy);
  ctx.rotate(r);
  ctx.scale(sx, sy);
  ctx.translate(-W / 2, -H / 2);
}

let focusScratch: Ctx2D | null = null;

/**
 * Zoom into the focus viewport (always inside the frame, so no empty edges),
 * then dim everything outside the spotlight area.
 */
function applyFocus(ctx: Ctx2D, f: FocusFrame, W: number, H: number): void {
  const v = f.viewport;
  const zoomed = v.w < 0.999 || v.h < 0.999 || v.x > 0.001 || v.y > 0.001;
  if (zoomed) {
    if (!focusScratch || focusScratch.canvas.width !== W || focusScratch.canvas.height !== H) {
      const c =
        typeof OffscreenCanvas !== 'undefined'
          ? new OffscreenCanvas(W, H)
          : Object.assign(document.createElement('canvas'), { width: W, height: H });
      focusScratch = c.getContext('2d') as Ctx2D;
    }
    focusScratch.globalCompositeOperation = 'copy';
    focusScratch.drawImage(ctx.canvas, 0, 0);
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'copy';
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(focusScratch.canvas, v.x * W, v.y * H, v.w * W, v.h * H, 0, 0, W, H);
    ctx.restore();
  }
  const s = f.spotlight;
  if (s && s.dim > 0.001) {
    // The spotlight area, where it lands after zooming.
    const x = ((s.rect.x - v.x) / v.w) * W;
    const y = ((s.rect.y - v.y) / v.h) * H;
    const w = (s.rect.w / v.w) * W;
    const h = (s.rect.h / v.h) * H;
    const r = Math.min(w, h, Math.min(W, H) * 0.08) * 0.25;
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = `rgb(0 0 0 / ${clamp01(s.dim)})`;
    ctx.fill('evenodd');
    // A soft rim so the area reads as highlighted.
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.lineWidth = Math.max(2, Math.min(W, H) * 0.003);
    ctx.strokeStyle = `rgb(255 255 255 / ${clamp01(s.dim * 0.9)})`;
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * Crop (percent of the frame from each edge), in the clip's own coordinates,
 * so it zooms, moves and rotates with the picture.
 */
function applyCrop(ctx: Ctx2D, l: number, t: number, r: number, b: number, W: number, H: number): void {
  if (l <= 0 && t <= 0 && r <= 0 && b <= 0) return;
  const x = (W * l) / 100;
  const y = (H * t) / 100;
  ctx.beginPath();
  ctx.rect(x, y, Math.max(0, W - x - (W * r) / 100), Math.max(0, H - y - (H * b) / 100));
  ctx.clip();
}

function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x));
}

function drawContain(ctx: Ctx2D, img: Drawable, W: number, H: number): void {
  const s = Math.min(W / img.width, H / img.height);
  const w = img.width * s;
  const h = img.height * s;
  ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
}
