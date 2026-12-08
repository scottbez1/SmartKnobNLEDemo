// The built-in demo project: short clips from Big Buck Bunny
// (© Blender Foundation, CC BY 3.0), bundled in public/demo/, plus sound
// effects synthesized for this project (CC0, scripts/make-sfx.mjs).
//
// It's built to show off the editor: sound and picture cuts that don't line
// up (J- and L-cuts), a picture-in-picture cutaway, titles on their own
// track, sound effects, an ambience bed, and volume keyframes.

import { addTrack, clipsForMedia, emptyProject, newId } from './core/timeline.ts';
import type { Clip, MediaClip, MediaInfo, Project, Track } from './core/types.ts';

export const DEMO_CREDIT = 'Big Buck Bunny © Blender Foundation · bigbuckbunny.org · CC BY 3.0';
const SFX_CREDIT = 'Sound effects synthesized for this demo (CC0)';

const FPS = 24;
const s = (sec: number) => Math.round(sec * FPS);

function bunny(file: string, name: string): MediaInfo {
  return {
    id: newId(),
    name,
    mimeType: 'video/mp4',
    durationFrames: 8 * FPS,
    durationSec: 8,
    hasVideo: true,
    hasAudio: true,
    width: 1920,
    height: 1080,
    source: { type: 'url', url: `./demo/${file}`, credit: DEMO_CREDIT },
  };
}

function sfx(file: string, name: string, seconds: number): MediaInfo {
  return {
    id: newId(),
    name,
    mimeType: 'audio/wav',
    durationFrames: Math.floor(seconds * FPS),
    durationSec: seconds,
    hasVideo: false,
    hasAudio: true,
    source: { type: 'url', url: `./demo/sfx/${file}`, credit: SFX_CREDIT },
  };
}

export function demoProject(): Project {
  let p = emptyProject(FPS, 1920, 1080);
  p = addTrack(p, 'video'); // V2: picture-in-picture
  p = addTrack(p, 'video'); // V3: titles
  p = addTrack(p, 'audio'); // A2: sound effects
  p = addTrack(p, 'audio'); // A3: ambience
  const [v3, v2, v1, a1, a2, a3] = p.tracks;

  const m = {
    meadow: bunny('meadow.mp4', 'Meadow.mp4'),
    burrow: bunny('burrow.mp4', 'Burrow.mp4'),
    butterfly: bunny('butterfly.mp4', 'Butterfly.mp4'),
    rodents: bunny('rodents.mp4', 'Rodents.mp4'),
    plan: bunny('the-plan.mp4', 'The plan.mp4'),
    showdown: bunny('showdown.mp4', 'Showdown.mp4'),
    whoosh: sfx('whoosh.wav', 'Whoosh.wav', 0.9),
    pop: sfx('pop.wav', 'Pop.wav', 0.18),
    chime: sfx('chime.wav', 'Chime.wav', 2.2),
    thud: sfx('thud.wav', 'Thud.wav', 0.6),
  };
  const media = Object.fromEntries(Object.values(m).map((x) => [x.id, x]));
  const clips: Clip[] = [];
  const dissolve = (frames: number) => ({ type: 'dissolve' as const, duration: frames });
  const dipBlack = (frames: number) => ({ type: 'dipBlack' as const, duration: frames });

  // --- Picture (V1) and its sound (A1). Each row: picture start/source/length,
  // then how much earlier (+) or later (−) the sound cuts in, in seconds.
  const shots: [MediaInfo, number, number, Clip['transitionIn'], number][] = [
    [m.meadow, 0.5, 4.5, dipBlack(24), 0],
    [m.burrow, 1, 5, dissolve(24), 0.5], // J-cut: hear the burrow before we see it
    [m.butterfly, 1, 4, undefined, 0],
    [m.rodents, 1.5, 4.5, dipBlack(20), 0],
    [m.plan, 1, 4, undefined, -0.75], // L-cut: the rodents keep talking over this shot
    [m.showdown, 0.5, 5.5, dissolve(16), 0],
  ];
  let at = 0;
  const audioStarts = shots.map(([, , , , lead], i) => shots.slice(0, i).reduce((t, r) => t + s(r[2]), 0) - s(lead));
  shots.forEach(([info, inSec, lenSec, transitionIn], i) => {
    const [video, audio] = clipsForMedia(info, at, v1.id, a1.id, s(inSec), s(lenSec)) as MediaClip[];
    clips.push({ ...video, transitionIn });
    // Sound runs from its own start to where the next shot's sound begins.
    const aStart = audioStarts[i];
    const aEnd = i + 1 < shots.length ? audioStarts[i + 1] : at + s(lenSec);
    clips.push({
      ...audio,
      start: aStart,
      duration: aEnd - aStart,
      sourceIn: s(inSec) - (at - aStart),
      transitionIn,
    });
    at += s(lenSec);
  });
  const end = at;
  // A slow push-in on the opening shot (keyframes are in source frames).
  const meadow = clips[0] as MediaClip;
  const ms = meadow.sourceIn;
  meadow.envelopes = {
    zoomX: [{ t: ms, v: 100 }, { t: ms + meadow.duration, v: 112 }],
    zoomY: [{ t: ms, v: 100 }, { t: ms + meadow.duration, v: 112 }],
  };
  // Fade the last shot (picture and sound) to black.
  for (const c of clips.slice(-2)) c.transitionOut = dipBlack(36);
  // Duck the last shot's sound under the closing chime (keyframes in source frames).
  const lastAudio = clips[clips.length - 1] as MediaClip;
  const chimeAt = end - s(3.1);
  const src = (frame: number) => lastAudio.sourceIn + (frame - lastAudio.start);
  lastAudio.envelopes = {
    gain: [
      { t: src(chimeAt - 6), v: 0 },
      { t: src(chimeAt + 4), v: -9 },
      { t: src(chimeAt + 40), v: -9 },
      { t: src(chimeAt + 60), v: -3 },
    ],
  };

  // --- V2: a picture-in-picture cutaway of the squirrel over the butterfly shot.
  clips.push({
    id: newId(), kind: 'media', mediaId: m.showdown.id, trackId: v2.id, stream: 'video',
    start: s(10.5), duration: s(2.25), sourceIn: s(4.5),
    transitionIn: dissolve(8), transitionOut: dissolve(8),
    attrs: { zoomX: 34, zoomY: 34, posX: 29, posY: -27 },
    // Grows and slides in from the right, then holds.
    envelopes: {
      zoomX: [{ t: s(4.5), v: 14 }, { t: s(4.5) + 12, v: 34 }],
      zoomY: [{ t: s(4.5), v: 14 }, { t: s(4.5) + 12, v: 34 }],
      posX: [{ t: s(4.5), v: 48 }, { t: s(4.5) + 12, v: 29 }],
    },
  });

  // --- V2: focus moves. A spotlight on the rodents, then a punch-in on the top
  // right edge of "The plan" (the viewport stays inside the frame at the edge).
  clips.push(
    {
      id: newId(), kind: 'focus', trackId: v2.id, start: s(14.25), duration: s(2.75),
      mode: 'spotlight', region: { x: 0.3, y: 0.38, w: 0.42, h: 0.5 }, ease: s(0.5), dim: 0.55,
    },
    {
      id: newId(), kind: 'focus', trackId: v2.id, start: s(18.75), duration: s(2.75),
      mode: 'zoom', region: { x: 0.58, y: 0.3, w: 0.42, h: 0.42 }, ease: s(0.6), dim: 0.6,
    },
  );

  // --- V3: titles.
  clips.push(
    {
      id: newId(), kind: 'text', text: 'Big Buck Bunny', trackId: v3.id, start: s(0.75), duration: s(3),
      transitionIn: dissolve(12), transitionOut: dissolve(12),
      // Rises into place as it fades in (title keyframes count from the clip start).
      envelopes: { posY: [{ t: 0, v: 6 }, { t: 18, v: 0 }] },
    },
    {
      id: newId(), kind: 'text', text: '© Blender Foundation · CC BY 3.0', trackId: v3.id,
      start: end - s(3), duration: s(3), transitionIn: dissolve(12),
    },
  );

  // --- A2: sound effects, each at its own level.
  const effect = (info: MediaInfo, startSec: number, gain: number): MediaClip => ({
    id: newId(), kind: 'media', mediaId: info.id, trackId: a2.id,
    start: s(startSec), duration: info.durationFrames, sourceIn: 0, attrs: { gain },
  });
  clips.push(
    effect(m.whoosh, 0.45, -8), // under the title coming in
    effect(m.pop, 10.5, -6), // the cutaway pops on
    effect(m.thud, 22, -4), // the showdown cut
    effect(m.chime, (end - s(3.1)) / FPS, -10), // the credit
  );

  // --- A3: meadow ambience as a bed, faded in and out with keyframes.
  clips.push({
    id: newId(), kind: 'media', mediaId: m.meadow.id, trackId: a3.id, stream: 'audio',
    start: s(13), duration: s(7.5), sourceIn: s(0.25), attrs: { gain: -14 },
    envelopes: {
      gain: [
        { t: s(0.25), v: -30 },
        { t: s(1.5), v: 0 },
        { t: s(6.25), v: 0 },
        { t: s(7.75), v: -30 },
      ],
    },
  });

  // Open V2's curves so the keyframes are visible straight away.
  const tracks = p.tracks.map((t) => (t.id === v2.id ? { ...t, expanded: true, lanes: ['zoomX', 'posX', 'opacity'] as Track['lanes'] } : t));
  return { ...p, tracks, media, clips };
}
