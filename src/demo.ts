// The built-in demo project: short clips from Big Buck Bunny
// (© Blender Foundation, CC BY 3.0), bundled in public/demo/

import { addTrack, clipsForMedia, emptyProject, newId } from './core/timeline.ts';
import type { Clip, MediaInfo, Project } from './core/types.ts';

export const DEMO_CREDIT = 'Big Buck Bunny © Blender Foundation · bigbuckbunny.org · CC BY 3.0';

const FPS = 24;
const CLIP_SECONDS = 8;

function bunny(file: string, name: string): MediaInfo {
  return {
    id: newId(),
    name,
    mimeType: 'video/mp4',
    durationFrames: CLIP_SECONDS * FPS,
    durationSec: CLIP_SECONDS,
    hasVideo: true,
    hasAudio: true,
    width: 1920,
    height: 1080,
    source: { type: 'url', url: `./demo/${file}`, credit: DEMO_CREDIT },
  };
}

export function demoProject(): Project {
  let p = emptyProject(FPS, 1920, 1080);
  p = addTrack(p, 'video'); // V2 for titles
  const [v2, v1, a1] = p.tracks;

  const m = {
    meadow: bunny('meadow.mp4', 'Meadow.mp4'),
    burrow: bunny('burrow.mp4', 'Burrow.mp4'),
    butterfly: bunny('butterfly.mp4', 'Butterfly.mp4'),
    rodents: bunny('rodents.mp4', 'Rodents.mp4'),
    plan: bunny('the-plan.mp4', 'The plan.mp4'),
    showdown: bunny('showdown.mp4', 'Showdown.mp4'),
  };
  const media = Object.fromEntries(Object.values(m).map((x) => [x.id, x]));
  const s = (sec: number) => Math.round(sec * FPS);

  // [media, source in (s), length (s), transition into this clip]
  const cuts: [MediaInfo, number, number, Clip['transitionIn']][] = [
    [m.meadow, 0.5, 4.5, { type: 'dipBlack', duration: 24 }], // fade up from black
    [m.burrow, 1, 5, { type: 'dissolve', duration: 24 }],
    [m.butterfly, 1, 4, undefined],
    [m.rodents, 1.5, 4.5, { type: 'dipBlack', duration: 20 }],
    [m.plan, 1, 4, undefined],
    [m.showdown, 0.5, 5.5, { type: 'dissolve', duration: 16 }],
  ];
  const clips: Clip[] = [];
  let at = 0;
  for (const [info, inSec, lenSec, transitionIn] of cuts) {
    // Picture on V1 with its sound linked on A1; the transition applies to both.
    for (const c of clipsForMedia(info, at, v1.id, a1.id, s(inSec), s(lenSec))) clips.push({ ...c, transitionIn });
    at += s(lenSec);
  }
  // Fade the last shot (picture and sound) to black.
  for (const c of clips.slice(-2)) c.transitionOut = { type: 'dipBlack', duration: 36 };
  clips.push(
    {
      id: newId(), kind: 'text', text: 'Big Buck Bunny', trackId: v2.id, start: s(0.75), duration: s(3),
      transitionIn: { type: 'dissolve', duration: 12 },
      transitionOut: { type: 'dissolve', duration: 12 },
    },
    {
      id: newId(), kind: 'text', text: '© Blender Foundation · CC BY 3.0', trackId: v2.id,
      start: at - s(3), duration: s(3), transitionIn: { type: 'dissolve', duration: 12 },
    },
  );
  return { ...p, media, clips };
}
