// Offline, frame-accurate export to MP4 or WebM with mixed audio.

import {
  type AudioCodec,
  AudioBufferSource,
  BufferTarget,
  CanvasSource,
  getFirstEncodableAudioCodec,
  getFirstEncodableVideoCodec,
  Mp4OutputFormat,
  Output,
  QUALITY_HIGH,
  WebMOutputFormat,
} from 'mediabunny';
import { audioSegments } from '../core/compose.ts';
import { totalFrames } from '../core/timeline.ts';
import type { Project } from '../core/types.ts';
import { scheduleAudio } from './audio.ts';
import { renderFrame, type MediaRegistry } from './render.ts';

export type ExportFormat = 'mp4' | 'webm';

export interface ExportResult {
  blob: Blob;
  fileName: string;
  videoCodec: string;
  audioCodec: AudioCodec | null;
}

export class ExportCancelled extends Error {
  constructor() {
    super('Export cancelled');
  }
}

const SAMPLE_RATE = 48000;

export async function exportProject(
  project: Project,
  media: MediaRegistry,
  format: ExportFormat,
  onProgress: (fraction: number, stage: string) => void,
  signal: AbortSignal,
): Promise<ExportResult> {
  const frames = totalFrames(project);
  const { fps, width, height } = project;
  const check = () => {
    if (signal.aborted) throw new ExportCancelled();
  };

  const output = new Output({
    format: format === 'mp4' ? new Mp4OutputFormat({ fastStart: 'in-memory' }) : new WebMOutputFormat(),
    target: new BufferTarget(),
  });

  const videoCodec = await getFirstEncodableVideoCodec(output.format.getSupportedVideoCodecs(), {
    width,
    height,
    frameRate: fps,
  });
  if (!videoCodec) {
    throw new Error(`This browser can't encode ${format.toUpperCase()} video. Try the other format.`);
  }
  const canvas =
    typeof OffscreenCanvas !== 'undefined'
      ? new OffscreenCanvas(width, height)
      : Object.assign(document.createElement('canvas'), { width, height });
  const ctx = canvas.getContext('2d') as OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;
  const videoSource = new CanvasSource(canvas, { codec: videoCodec, bitrate: QUALITY_HIGH });
  output.addVideoTrack(videoSource, { frameRate: fps });

  // Mix all audio offline first.
  onProgress(0, 'Mixing audio');
  let mixed: AudioBuffer | null = null;
  let audioSource: AudioBufferSource | null = null;
  let audioCodec: AudioCodec | null = null;
  const segs = audioSegments(project);
  if (segs.length > 0) {
    audioCodec = await getFirstEncodableAudioCodec(output.format.getSupportedAudioCodecs(), {
      numberOfChannels: 2,
      sampleRate: SAMPLE_RATE,
    });
    if (audioCodec) {
      const length = Math.ceil((frames / fps) * SAMPLE_RATE);
      const offline = new OfflineAudioContext(2, length, SAMPLE_RATE);
      const buffers = new Map<string, AudioBuffer>();
      for (const id of new Set(segs.map((s) => s.clip.mediaId))) {
        const buf = await media.get(id)?.getAudio(offline);
        if (buf) buffers.set(id, buf);
        check();
      }
      scheduleAudio(offline, project, media, buffers, 0, 0);
      mixed = await offline.startRendering();
      audioSource = new AudioBufferSource({ codec: audioCodec, bitrate: QUALITY_HIGH });
      output.addAudioTrack(audioSource);
    }
  }
  check();

  // Pictures come from decoders of our own: the live preview shares the
  // player's (one per clip), and anything it shows while we export (a knob
  // turn, playback) would otherwise seek them back and forth under us.
  const video: MediaRegistry = new Map([...media].map(([id, h]) => [id, h.fork()]));

  await output.start();
  try {
    let audioSent = 0; // samples
    for (let f = 0; f < frames; f++) {
      check();
      await renderFrame(ctx, project, f, video, true);
      await videoSource.add(f / fps, 1 / fps);
      // Interleave audio roughly once per second of video.
      if (mixed && audioSource && ((f + 1) % fps === 0 || f === frames - 1)) {
        const upTo = f === frames - 1 ? mixed.length : Math.min(mixed.length, Math.round(((f + 1) / fps) * SAMPLE_RATE));
        if (upTo > audioSent) {
          await audioSource.add(sliceBuffer(mixed, audioSent, upTo));
          audioSent = upTo;
        }
      }
      if (f % 5 === 0) onProgress(f / frames, 'Rendering');
    }
    onProgress(1, 'Finishing');
    await output.finalize();
  } catch (e) {
    await output.cancel().catch(() => undefined);
    throw e;
  } finally {
    for (const h of video.values()) h.dispose();
  }

  const buf = (output.target as BufferTarget).buffer!;
  const mime = await output.getMimeType();
  return {
    blob: new Blob([buf], { type: mime }),
    fileName: `smartknob-edit.${format}`,
    videoCodec,
    audioCodec,
  };
}

function sliceBuffer(src: AudioBuffer, start: number, end: number): AudioBuffer {
  const out = new AudioBuffer({ length: end - start, numberOfChannels: src.numberOfChannels, sampleRate: src.sampleRate });
  for (let ch = 0; ch < src.numberOfChannels; ch++) {
    out.copyToChannel(src.getChannelData(ch).subarray(start, end), ch);
  }
  return out;
}
