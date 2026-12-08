// Pure math for the three SmartKnob modes (see docs/SPEC.md).

export type KnobMode = 'scroll' | 'frames' | 'speed';

export const MODE_ORDER: KnobMode[] = ['scroll', 'frames', 'speed'];

export const MODE_TEXT: Record<KnobMode, string> = {
  scroll: 'SKDEMO_Scroll',
  frames: 'SKDEMO_Frames',
  speed: 'SKDEMO_Speed',
};

export function nextMode(m: KnobMode): KnobMode {
  return MODE_ORDER[(MODE_ORDER.indexOf(m) + 1) % MODE_ORDER.length];
}

export function modeFromText(text: string): KnobMode | undefined {
  return MODE_ORDER.find((m) => MODE_TEXT[m] === text);
}

/** Timeline pixels per knob position in Scroll mode. */
export const SCROLL_PX_PER_POSITION = 5;

export function scrollMaxPosition(totalFrames: number, zoomPxPerFrame: number): number {
  return Math.max(0, Math.round(((totalFrames - 1) * zoomPxPerFrame) / SCROLL_PX_PER_POSITION));
}

export function scrollPositionToFrame(
  position: number,
  subPosition: number,
  zoomPxPerFrame: number,
): number {
  return ((position + subPosition) * SCROLL_PX_PER_POSITION) / zoomPxPerFrame;
}

export function frameToScrollPosition(frame: number, zoomPxPerFrame: number): {
  position: number;
  subPosition: number;
} {
  const exact = (frame * zoomPxPerFrame) / SCROLL_PX_PER_POSITION;
  const position = Math.round(exact);
  return { position, subPosition: exact - position };
}

/** Knob positions of the `count` edit points nearest to `currentPosition`. */
export function nearestDetents(
  editFrames: number[],
  currentPosition: number,
  zoomPxPerFrame: number,
  count = 5,
): number[] {
  const positions = [
    ...new Set(editFrames.map((f) => frameToScrollPosition(f, zoomPxPerFrame).position)),
  ];
  positions.sort((a, b) => Math.abs(a - currentPosition) - Math.abs(b - currentPosition) || a - b);
  return positions.slice(0, count).sort((a, b) => a - b);
}

/** Map a detent position back to its exact edit frame, if it is one. */
export function detentFrame(
  position: number,
  editFrames: number[],
  zoomPxPerFrame: number,
): number | undefined {
  return editFrames.find((f) => frameToScrollPosition(f, zoomPxPerFrame).position === position);
}

/**
 * Frames mode detent width: wider when zoomed in, so one click matches how big
 * a frame looks on the timeline. 0.6° per timeline pixel, kept between 1.2°
 * (finest the knob resolves comfortably) and 15°.
 */
export const FRAME_DEG_PER_PX = 0.6;
export function frameDetentDegrees(zoomPxPerFrame: number): number {
  return Math.round(Math.min(15, Math.max(1.2, zoomPxPerFrame * FRAME_DEG_PER_PX)) * 10) / 10;
}

export const SPEED_MAX = 6;

/** Speed-mode bounds: closed to 0 at the timeline start/end. */
export function speedBounds(playhead: number, totalFrames: number): { min: number; max: number } {
  return {
    min: playhead <= 0 ? 0 : -SPEED_MAX,
    max: playhead >= totalFrames - 1 ? 0 : SPEED_MAX,
  };
}

/** The knob position that plays at `speed` (inverse of speedFromKnob, to whole detents). */
export function knobForSpeed(speed: number): number {
  if (speed === 0) return 0;
  const n = Math.round(Math.log2(Math.abs(speed)) + 1);
  return Math.sign(speed) * Math.max(1, Math.min(SPEED_MAX, n));
}

/** Playback speed multiplier from knob position + sub-position. */
export function speedFromKnob(position: number, subPosition: number): number {
  const a = Math.abs(subPosition);
  const frac = Math.min(1, Math.max(0, (a - 0.1) / 0.8));
  const n = position + Math.sign(subPosition) * frac;
  if (n === 0) return 0;
  const speed = Math.sign(n) * 2 ** (Math.abs(n) - 1);
  return Math.trunc(speed * 10) / 10;
}
