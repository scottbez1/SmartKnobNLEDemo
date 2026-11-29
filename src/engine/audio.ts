// Schedules the timeline's audio on a Web Audio context.
// Shared by live preview (AudioContext) and export (OfflineAudioContext).

import { audioSegments } from '../core/compose.ts';
import type { Project } from '../core/types.ts';
import type { MediaRegistry } from './render.ts';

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
    const gain = ctx.createGain();
    src.connect(gain).connect(destination);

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
