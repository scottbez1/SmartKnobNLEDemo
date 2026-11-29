// Draws one composited timeline frame to a 2D canvas.

import { trackFrameAt, videoTracksBottomUp, type Layer } from '../core/compose.ts';
import type { Project, TextClip } from '../core/types.ts';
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
): Promise<void> {
  const tracks = videoTracksBottomUp(project).map((t) => trackFrameAt(project, t, frame));

  // Fetch every image first so drawing happens in one synchronous pass.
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

  const { width: W, height: H } = ctx.canvas;
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  tracks.forEach((tf, i) => {
    for (const { layer, image } of prepared[i]) {
      ctx.globalAlpha = clamp01(layer.alpha);
      if (layer.clip.kind === 'text') drawTitle(ctx, layer.clip, W, H);
      else if (image) drawContain(ctx, image, W, H);
    }
    if (tf.overlay && tf.overlay.alpha > 0) {
      ctx.globalAlpha = clamp01(tf.overlay.alpha);
      ctx.fillStyle = tf.overlay.color === 'black' ? '#000' : '#fff';
      ctx.fillRect(0, 0, W, H);
    }
  });
  ctx.restore();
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

function drawTitle(ctx: Ctx2D, clip: TextClip, W: number, H: number): void {
  const lines = clip.text.split('\n');
  const size = Math.round(H * 0.085);
  ctx.font = `700 ${size}px "Inter Tight", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const lineH = size * 1.2;
  const top = H * 0.78 - ((lines.length - 1) * lineH) / 2;
  ctx.shadowColor = 'rgb(0 0 0 / 0.6)';
  ctx.shadowBlur = size * 0.25;
  ctx.shadowOffsetY = size * 0.05;
  ctx.fillStyle = '#fff';
  lines.forEach((line, i) => ctx.fillText(line, W / 2, top + i * lineH, W * 0.9));
  ctx.shadowColor = 'transparent';
}
