// A built-in demo project with procedurally generated footage and music,
// so the editor can be tried on any device without importing files.

import { addTrack, emptyProject, newId } from './core/timeline.ts';
import type { Clip, MediaInfo, Project, SyntheticPreset } from './core/types.ts';

const FPS = 30;

function synth(name: string, seconds: number, preset: SyntheticPreset, video = true): MediaInfo {
  return {
    id: newId(),
    name,
    mimeType: video ? 'video/x-demo' : 'audio/x-demo',
    durationFrames: seconds * FPS,
    hasVideo: video,
    hasAudio: !!(preset.toneHz || preset.melody),
    width: video ? 640 : undefined,
    height: video ? 360 : undefined,
    source: { type: 'synthetic', preset },
  };
}

export function demoProject(): Project {
  let p = emptyProject(FPS, 1280, 720);
  p = addTrack(p, 'video'); // V2 on top for titles
  p = addTrack(p, 'audio'); // A2 for music
  const [v2, v1, a1, a2] = p.tracks;

  const sunrise = synth('Sunrise.mp4', 12, { hue: 18, label: 'Sunrise', pattern: 'bars', toneHz: 330 });
  const orbit = synth('Orbit.mp4', 12, { hue: 220, label: 'Orbit', pattern: 'orbit', toneHz: 440 });
  const tide = synth('Tide.webm', 12, { hue: 175, label: 'Tide', pattern: 'waves', toneHz: 262 });
  const lattice = synth('Lattice.mp4', 12, { hue: 285, label: 'Lattice', pattern: 'grid', toneHz: 392 });
  const music = synth(
    'Groove.wav',
    40,
    { hue: 0, label: 'Groove', pattern: 'bars', melody: [262, 330, 392, 330, 294, 349, 440, 349] },
    false,
  );

  const media = Object.fromEntries([sunrise, orbit, tide, lattice, music].map((m) => [m.id, m]));
  const s = (sec: number) => Math.round(sec * FPS);

  const clips: Clip[] = [
    { id: newId(), kind: 'media', mediaId: sunrise.id, trackId: v1.id, start: 0, duration: s(4), sourceIn: s(1) },
    {
      id: newId(), kind: 'media', mediaId: orbit.id, trackId: v1.id, start: s(4), duration: s(4.5), sourceIn: s(2),
      transitionIn: { type: 'dissolve', duration: 20 },
    },
    {
      id: newId(), kind: 'media', mediaId: tide.id, trackId: v1.id, start: s(8.5), duration: s(4), sourceIn: s(3),
      transitionIn: { type: 'dipBlack', duration: 24 },
    },
    {
      id: newId(), kind: 'media', mediaId: lattice.id, trackId: v1.id, start: s(12.5), duration: s(3.5), sourceIn: 0,
      transitionIn: { type: 'dipWhite', duration: 18 },
    },
    {
      id: newId(), kind: 'text', text: 'SmartKnob NLE', trackId: v2.id, start: s(0.5), duration: s(3),
      transitionIn: { type: 'dissolve', duration: 12 },
    },
    {
      id: newId(), kind: 'text', text: 'Dip to black', trackId: v2.id, start: s(9), duration: s(2.5),
      transitionIn: { type: 'dissolve', duration: 10 },
    },
    { id: newId(), kind: 'media', mediaId: music.id, trackId: a1.id, start: 0, duration: s(16), sourceIn: 0 },
  ];
  void a2;
  return { ...p, media, clips };
}
