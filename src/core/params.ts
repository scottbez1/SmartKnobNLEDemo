// The registry of editable clip parameters.
//
// Everything that edits a parameter (the attributes drawer today; the
// timeline envelope editor; later control surfaces such as a FaderBuddy)
// goes through these descriptors, so a parameter is addressed the same way
// everywhere: (clip id, param id).

import type { Clip, ClipAttrs } from './types.ts';
import { evalEnvelope } from './envelope.ts';

export type ParamId = keyof ClipAttrs;

export interface ParamDef {
  id: ParamId;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  default: number;
  /** Which clips it applies to. */
  appliesTo: 'picture' | 'sound';
  /** Can be keyframed with an envelope. */
  keyframable: boolean;
  /**
   * How keyframes combine with the static value: 'offset' adds them (volume:
   * the line keeps its level and keyframes ride on it), 'absolute' replaces it.
   */
  envelope: 'offset' | 'absolute';
  group: string;
  /** Curve color in automation lanes. */
  color: string;
}

export const PARAMS: ParamDef[] = [
  { id: 'gain', label: 'Volume', unit: 'dB', min: -60, max: 12, step: 0.1, default: 0, appliesTo: 'sound', keyframable: true, envelope: 'offset', group: 'Audio', color: '#ffd36b' },
  { id: 'zoomX', label: 'Zoom X', unit: '%', min: 1, max: 400, step: 1, default: 100, appliesTo: 'picture', keyframable: true, envelope: 'absolute', group: 'Transform', color: '#6bc6ff' },
  { id: 'zoomY', label: 'Zoom Y', unit: '%', min: 1, max: 400, step: 1, default: 100, appliesTo: 'picture', keyframable: true, envelope: 'absolute', group: 'Transform', color: '#4f8cff' },
  { id: 'posX', label: 'Position X', unit: '%', min: -100, max: 100, step: 0.1, default: 0, appliesTo: 'picture', keyframable: true, envelope: 'absolute', group: 'Transform', color: '#ff8a65' },
  { id: 'posY', label: 'Position Y', unit: '%', min: -100, max: 100, step: 0.1, default: 0, appliesTo: 'picture', keyframable: true, envelope: 'absolute', group: 'Transform', color: '#ff5fa2' },
  { id: 'rotation', label: 'Rotation', unit: '°', min: -180, max: 180, step: 0.5, default: 0, appliesTo: 'picture', keyframable: true, envelope: 'absolute', group: 'Transform', color: '#b388ff' },
  { id: 'cropLeft', label: 'Crop Left', unit: '%', min: 0, max: 100, step: 0.1, default: 0, appliesTo: 'picture', keyframable: true, envelope: 'absolute', group: 'Crop', color: '#ffb74d' },
  { id: 'cropTop', label: 'Crop Top', unit: '%', min: 0, max: 100, step: 0.1, default: 0, appliesTo: 'picture', keyframable: true, envelope: 'absolute', group: 'Crop', color: '#e6ee9c' },
  { id: 'cropRight', label: 'Crop Right', unit: '%', min: 0, max: 100, step: 0.1, default: 0, appliesTo: 'picture', keyframable: true, envelope: 'absolute', group: 'Crop', color: '#4dd0e1' },
  { id: 'cropBottom', label: 'Crop Bottom', unit: '%', min: 0, max: 100, step: 0.1, default: 0, appliesTo: 'picture', keyframable: true, envelope: 'absolute', group: 'Crop', color: '#f48fb1' },
  { id: 'opacity', label: 'Opacity', unit: '%', min: 0, max: 100, step: 1, default: 100, appliesTo: 'picture', keyframable: true, envelope: 'absolute', group: 'Composite', color: '#7be495' },
];

export const PARAM_BY_ID = Object.fromEntries(PARAMS.map((p) => [p.id, p])) as Record<ParamId, ParamDef>;

export function paramValue(c: Clip, id: ParamId): number {
  return c.attrs?.[id] ?? PARAM_BY_ID[id].default;
}

export function clampParam(id: ParamId, v: number): number {
  const d = PARAM_BY_ID[id];
  return Math.max(d.min, Math.min(d.max, v));
}

/** Set a static attribute (removing it when it equals the default). */
export function withParam(c: Clip, id: ParamId, v: number): Clip {
  const value = clampParam(id, v);
  const attrs = { ...c.attrs };
  if (value === PARAM_BY_ID[id].default) delete attrs[id];
  else attrs[id] = value;
  return { ...c, attrs: Object.keys(attrs).length ? attrs : undefined };
}

/**
 * Time inside a clip that keyframes are measured in: source frames for media
 * (so keyframes stick to the content), frames from the clip start for titles.
 */
export function clipTimeAt(c: Clip, frame: number): number {
  return (c.kind === 'media' ? c.sourceIn : 0) + (frame - c.start);
}

/** Clip time of the clip's first frame. */
export function clipTimeStart(c: Clip): number {
  return c.kind === 'media' ? c.sourceIn : 0;
}

/** The value of a parameter at clip time `t`, keyframes included. */
export function paramAt(c: Clip, id: ParamId, t: number): number {
  const def = PARAM_BY_ID[id];
  const base = paramValue(c, id);
  const pts = c.envelopes?.[id];
  if (!pts || pts.length === 0) return base;
  return def.envelope === 'offset' ? base + evalEnvelope(pts, t, 0) : evalEnvelope(pts, t, base);
}

/** Whether a parameter has keyframes on this clip. */
export function isKeyed(c: Clip, id: ParamId): boolean {
  return (c.envelopes?.[id]?.length ?? 0) > 0;
}

/** Parameters that apply to clips on a track of this kind. */
export function paramsFor(kind: 'video' | 'audio'): ParamDef[] {
  return PARAMS.filter((d) => d.appliesTo === (kind === 'video' ? 'picture' : 'sound'));
}
