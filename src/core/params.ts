// The registry of editable clip parameters.
//
// Everything that edits a parameter (the attributes drawer today; the
// timeline envelope editor; later control surfaces such as a FaderBuddy)
// goes through these descriptors, so a parameter is addressed the same way
// everywhere: (clip id, param id).

import type { Clip, ClipAttrs } from './types.ts';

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
  group: string;
}

export const PARAMS: ParamDef[] = [
  { id: 'gain', label: 'Volume', unit: 'dB', min: -60, max: 12, step: 0.1, default: 0, appliesTo: 'sound', keyframable: true, group: 'Audio' },
  { id: 'zoomX', label: 'Zoom X', unit: '%', min: 1, max: 400, step: 1, default: 100, appliesTo: 'picture', keyframable: false, group: 'Transform' },
  { id: 'zoomY', label: 'Zoom Y', unit: '%', min: 1, max: 400, step: 1, default: 100, appliesTo: 'picture', keyframable: false, group: 'Transform' },
  { id: 'posX', label: 'Position X', unit: '%', min: -100, max: 100, step: 0.1, default: 0, appliesTo: 'picture', keyframable: false, group: 'Transform' },
  { id: 'posY', label: 'Position Y', unit: '%', min: -100, max: 100, step: 0.1, default: 0, appliesTo: 'picture', keyframable: false, group: 'Transform' },
  { id: 'rotation', label: 'Rotation', unit: '°', min: -180, max: 180, step: 0.5, default: 0, appliesTo: 'picture', keyframable: false, group: 'Transform' },
  { id: 'opacity', label: 'Opacity', unit: '%', min: 0, max: 100, step: 1, default: 100, appliesTo: 'picture', keyframable: false, group: 'Composite' },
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
