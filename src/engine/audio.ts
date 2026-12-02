// Schedules the timeline's audio on a Web Audio context.
// Shared by live preview (AudioContext) and export (OfflineAudioContext).

import { audioSegments } from '../core/compose.ts';
import type { MediaClip, Project } from '../core/types.ts';
import { dbToGain, evalEnvelope, sourceFrameAt } from '../core/envelope.ts';
import type { MediaRegistry } from './render.ts';

/**
 * Program a clip's volume (static gain plus keyframes, in dB) onto an
 * AudioParam, from timeline frame `from` to `to`.
 */
function scheduleLevel(
  param: AudioParam,
  clip: MediaClip,
  fps: number,
  fromFrame: number,
  when: number,
  startAt: number,
  from: number,
  to: number,
): void {
  const base = clip.attrs?.gain ?? 0;
  const pts = clip.envelopes?.gain;
  const at = (frame: number) => when + (frame - fromFrame) / fps;
  const dbAt = (frame: number) => base + evalEnvelope(pts, sourceFrameAt(clip, frame), 0);
  param.setValueAtTime(dbToGain(dbAt(from)), startAt);
  if (!pts || pts.length === 0) return;
  // Ramp linearly between keyframes inside the range. (Linear in gain, not dB:
  // close enough between nearby points, and what Web Audio can do natively.)
  for (const p of pts) {
    const frame = clip.start + (p.t - clip.sourceIn);
    if (frame <= from || frame >= to) continue;
    param.linearRampToValueAtTime(dbToGain(base + p.v), at(frame));
  }
  param.linearRampToValueAtTime(dbToGain(dbAt(to)), at(to));
}

export interface Scheduled {
  stop(): void;
}

/**
 * Play the timeline from `fromFrame`, starting at context time `when`.
 * Media whose audio is not decoded yet is skipped.
 */
export function scheduleAudio(
  ctx: BaseAudioContext,
  project: Project,
  media: MediaRegistry,
  buffers: Map<string, AudioBuffer>,
  fromFrame: number,
  when: number,
  destination: AudioNode = ctx.destination,
): Scheduled {
  const fps = project.fps;
  const nodes: AudioBufferSourceNode[] = [];
  for (const seg of audioSegments(project)) {
    if (seg.end <= fromFrame) continue;
    const buf = buffers.get(seg.clip.mediaId);
    if (!buf || !media.has(seg.clip.mediaId)) continue;

    const skip = Math.max(0, fromFrame - seg.start); // frames already played
    const startAt = when + Math.max(0, seg.start - fromFrame) / fps;
    const offset = (seg.sourceStart + skip) / fps;
    const dur = (seg.end - seg.start - skip) / fps;
    if (dur <= 0 || offset >= buf.duration) continue;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    const gain = ctx.createGain(); // transition fades
    const level = ctx.createGain(); // clip volume and its keyframes
    src.connect(gain).connect(level).connect(destination);
    scheduleLevel(level.gain, seg.clip, fps, fromFrame, when, startAt, seg.start + skip, seg.end);

    // Fade envelopes, in absolute context time.
    const segStartT = when + (seg.start - fromFrame) / fps;
    const segEndT = when + (seg.end - fromFrame) / fps;
    gain.gain.setValueAtTime(1, startAt);
    if (seg.fadeIn > 0) {
      const fEnd = segStartT + seg.fadeIn / fps;
      if (fEnd > startAt) {
        const level = Math.max(0, Math.min(1, (startAt - segStartT) / (seg.fadeIn / fps)));
        gain.gain.setValueAtTime(level, startAt);
        gain.gain.linearRampToValueAtTime(1, fEnd);
      }
    }
    if (seg.fadeOut > 0) {
      const fStart = Math.max(startAt, segEndT - seg.fadeOut / fps);
      gain.gain.setValueAtTime(1, fStart);
      gain.gain.linearRampToValueAtTime(0, segEndT);
    }
    src.start(startAt, offset, dur);
    nodes.push(src);
  }
  return {
    stop() {
      for (const n of nodes) {
        try {
          n.stop();
        } catch {
          /* already stopped */
        }
        n.disconnect();
      }
    },
  };
}
