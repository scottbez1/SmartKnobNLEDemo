// Automation lanes: an expandable area under a track that plots chosen clip
// parameters over time as separate curves, and lets you edit the keyframes.

import { useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { addPoint, evalEnvelope, movePoint, removePoint, withEnvelope } from '../core/envelope.ts';
import {
  PARAM_BY_ID,
  clipTimeAt,
  clipTimeStart,
  isKeyed,
  paramAt,
  paramValue,
  paramsFor,
  withParam,
  type ParamDef,
  type ParamId,
} from '../core/params.ts';
import { clipEnd, type Clip, type EnvelopePoint, type Project, type Track } from '../core/types.ts';
import { Icon } from './icons.tsx';

export const AUTO_H = 128;

/** Plot range: zoom is shown up to 200% so normal values aren't squashed at the bottom. */
function viewRange(d: ParamDef): [number, number] {
  if (d.id === 'zoomX' || d.id === 'zoomY') return [0, 200];
  return [d.min, d.max];
}
const toY = (d: ParamDef, v: number) => {
  const [lo, hi] = viewRange(d);
  return Math.max(0, Math.min(1, 1 - (v - lo) / (hi - lo)));
};
const fromY = (d: ParamDef, y: number) => {
  const [lo, hi] = viewRange(d);
  return lo + (1 - y) * (hi - lo);
};
const roundTo = (d: ParamDef, v: number) => Math.max(d.min, Math.min(d.max, Math.round(v / d.step) * d.step));

export function defaultLanes(track: Track): ParamId[] {
  return track.kind === 'audio' ? ['gain'] : ['opacity', 'zoomX'];
}

interface Props {
  track: Track;
  /** Shown project (may be a preview mid-drag). */
  project: Project;
  /** Committed project; edits are computed from it. */
  base: Project;
  zoom: number;
  width: number;
  playhead: number;
  active: ParamId | undefined;
  onActive(id: ParamId): void;
  onLanes(lanes: ParamId[]): void;
  /** Replace one clip; `commit` makes it an undo step. */
  onEditClip(next: Clip, commit: boolean): void;
  onSeek(frame: number): void;
}

export function AutomationRow(props: Props) {
  const { track, project, zoom, width } = props;
  const lanes = (track.lanes ?? defaultLanes(track)).filter((id) => PARAM_BY_ID[id]);
  const active = props.active && lanes.includes(props.active) ? props.active : lanes[0];
  const [menu, setMenu] = useState(false);
  const available = paramsFor(track.kind).filter((d) => !lanes.includes(d.id));
  // Focus clips have no attributes to automate.
  const clips = project.clips.filter((c) => c.trackId === track.id && c.kind !== 'focus');
  const def = active ? PARAM_BY_ID[active] : undefined;
  const underPlayhead = clips.find((c) => props.playhead >= c.start && props.playhead < clipEnd(c));

  const keyAtPlayhead = () => {
    if (!def || !underPlayhead) return;
    const base = props.base.clips.find((c) => c.id === underPlayhead.id) ?? underPlayhead;
    const t = clipTimeAt(base, Math.round(props.playhead));
    props.onEditClip(addKey(base, def, t), true);
  };

  return (
    <div className="tl-auto-row" style={{ height: AUTO_H }} data-auto={track.name} data-testid="automation">
      <div className="tl-auto-head">
        <div className="auto-chips">
          {lanes.map((id) => {
            const d = PARAM_BY_ID[id];
            return (
              <span
                key={id}
                className={id === active ? 'auto-chip on' : 'auto-chip'}
                style={{ ['--c' as string]: d.color }}
              >
                <button onClick={() => props.onActive(id)} title={`Edit ${d.label}`} data-testid={`lane-${id}`}>
                  <span className="auto-dot" />
                  {d.label}
                </button>
                <button
                  className="auto-x"
                  title={`Remove ${d.label} from this track's curves`}
                  onClick={() => props.onLanes(lanes.filter((x) => x !== id))}
                >
                  ×
                </button>
              </span>
            );
          })}
        </div>
        <div className="auto-tools">
          <span className="auto-add-wrap">
            <button
              className="chip"
              disabled={available.length === 0}
              onClick={() => setMenu((m) => !m)}
              title="Show another attribute"
              data-testid="lane-add"
            >
              <Icon name="plus" size={11} /> Attribute
            </button>
            {menu && (
              <span className="auto-menu" role="menu">
                {available.map((d) => (
                  <button
                    key={d.id}
                    role="menuitem"
                    style={{ ['--c' as string]: d.color }}
                    onClick={() => {
                      props.onLanes([...lanes, d.id]);
                      props.onActive(d.id);
                      setMenu(false);
                    }}
                    data-testid={`lane-add-${d.id}`}
                  >
                    <span className="auto-dot" />
                    {d.label}
                  </button>
                ))}
              </span>
            )}
          </span>
          <button
            className="chip"
            disabled={!def || !underPlayhead}
            onClick={keyAtPlayhead}
            title={def ? `Add a ${def.label} keyframe at the playhead` : ''}
            data-testid="key-at-playhead"
          >
            ◆ at playhead
          </button>
        </div>
      </div>
      <div
        className="tl-auto-lane"
        style={{ width }}
        onClick={(e) => {
          if (e.target !== e.currentTarget) return;
          const r = e.currentTarget.getBoundingClientRect();
          props.onSeek(Math.round((e.clientX - r.left) / zoom));
        }}
      >
        {def && <div className="auto-scale">{scaleLabel(def)}</div>}
        {clips.map((c) => (
          <ClipCurves
            key={c.id}
            clip={c}
            base={props.base.clips.find((b) => b.id === c.id) ?? c}
            zoom={zoom}
            lanes={lanes}
            active={active}
            onEdit={props.onEditClip}
          />
        ))}
      </div>
    </div>
  );
}

function scaleLabel(d: ParamDef): string {
  const [lo, hi] = viewRange(d);
  return `${d.label}: ${lo}–${hi}${d.unit}`;
}

/** Add a keyframe at clip time `t`, holding the current value there. */
export function addKey(c: Clip, d: ParamDef, t: number): Clip {
  const pts = c.envelopes?.[d.id];
  const v = d.envelope === 'offset' ? evalEnvelope(pts, t, 0) : paramAt(c, d.id, t);
  return withEnvelope(c, d.id, addPoint(pts, t, v));
}

interface Drag {
  id: number;
  kind: 'line' | number;
  y0: number;
  h: number;
  start: Clip;
}

/** One clip's curves in a track's automation area. */
function ClipCurves(props: {
  clip: Clip;
  base: Clip;
  zoom: number;
  lanes: ParamId[];
  active: ParamId | undefined;
  onEdit(next: Clip, commit: boolean): void;
}) {
  const { clip, zoom, lanes, active } = props;
  const w = Math.max(2, clip.duration * zoom);
  const t0 = clipTimeStart(clip);
  const t1 = t0 + clip.duration;
  const xOf = (t: number) => ((t - t0) / clip.duration) * w;
  const tOf = (x: number) => Math.round(t0 + (x / w) * clip.duration);
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const last = useRef<Clip | null>(null);

  const line = (d: ParamDef) => {
    const pts = (clip.envelopes?.[d.id] ?? []).filter((p) => p.t > t0 && p.t < t1);
    const vs = [
      { x: 0, v: paramAt(clip, d.id, t0) },
      ...pts.map((p) => ({ x: xOf(p.t), v: paramAt(clip, d.id, p.t) })),
      { x: w, v: paramAt(clip, d.id, t1) },
    ];
    return vs.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${(toY(d, p.v) * 100).toFixed(2)}`).join(' ');
  };

  const def = active ? PARAM_BY_ID[active] : undefined;
  const pts: EnvelopePoint[] = (def && clip.envelopes?.[def.id]) || [];

  const rect = () => box.current!.getBoundingClientRect();
  const onDown = (e: RPointerEvent<Element>, kind: 'line' | number) => {
    if (!def) return;
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, kind, y0: e.clientY, h: rect().height, start: props.base };
    last.current = null;
  };
  const onMove = (e: RPointerEvent<Element>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId || !def) return;
    e.stopPropagation();
    const start = d.start;
    const [lo, hi] = viewRange(def);
    const dv = (-(e.clientY - d.y0) / d.h) * (hi - lo);
    let next: Clip;
    const startPts = start.envelopes?.[def.id] ?? [];
    if (d.kind === 'line') {
      if (!isKeyed(start, def.id) || def.envelope === 'offset') {
        // Constant value (or volume's base level): move it.
        next = withParam(start, def.id, roundTo(def, paramValue(start, def.id) + dv));
      } else {
        // Keyed: move the whole curve up or down.
        next = withEnvelope(
          start,
          def.id,
          startPts.map((p) => ({ t: p.t, v: roundTo(def, p.v + dv) })),
        );
      }
    } else {
      const r = rect();
      const t = tOf(e.clientX - r.left);
      const y = (e.clientY - r.top) / r.height;
      let v = roundTo(def, fromY(def, Math.max(0, Math.min(1, y))));
      if (def.envelope === 'offset') v = v - paramValue(start, def.id);
      next = withEnvelope(start, def.id, movePoint(startPts, d.kind, Math.max(t0, Math.min(t1, t)), v));
    }
    last.current = next;
    props.onEdit(next, false);
  };
  const onUp = (e: RPointerEvent<Element>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    e.stopPropagation();
    drag.current = null;
    if (last.current) props.onEdit(last.current, true);
  };
  const addAt = (e: React.MouseEvent) => {
    if (!def) return;
    e.stopPropagation();
    props.onEdit(addKey(props.base, def, tOf(e.clientX - rect().left)), true);
  };
  const removeAt = (e: React.MouseEvent, i: number) => {
    if (!def) return;
    e.stopPropagation();
    const startPts = props.base.envelopes?.[def.id] ?? [];
    props.onEdit(withEnvelope(props.base, def.id, removePoint(startPts, i)), true);
  };

  return (
    <div
      ref={box}
      className="auto-clip"
      style={{ transform: `translateX(${clip.start * zoom}px)`, width: w }}
      onDoubleClick={addAt}
      onClick={(e) => e.stopPropagation()}
      data-testid="auto-clip"
      data-auto-clip-id={clip.id}
    >
      <svg viewBox={`0 0 ${w} 100`} preserveAspectRatio="none" className="auto-svg">
        {lanes
          .filter((id) => id !== active)
          .map((id) => (
            <path key={id} d={line(PARAM_BY_ID[id])} className="auto-path dim" style={{ stroke: PARAM_BY_ID[id].color }} vectorEffect="non-scaling-stroke" />
          ))}
        {def && (
          <>
            <path d={line(def)} className="auto-path" style={{ stroke: def.color }} vectorEffect="non-scaling-stroke" />
            <path
              d={line(def)}
              className="auto-hit"
              vectorEffect="non-scaling-stroke"
              onPointerDown={(e) => onDown(e, 'line')}
              onPointerMove={onMove}
              onPointerUp={onUp}
              data-testid="auto-line"
            >
              <title>
                {isKeyed(clip, def.id) && def.envelope === 'absolute'
                  ? `${def.label}: drag to move the whole curve · double-click to add a keyframe`
                  : `${def.label} ${paramValue(clip, def.id)}${def.unit}: drag to change · double-click to add a keyframe`}
              </title>
            </path>
          </>
        )}
      </svg>
      {def &&
        pts.map((p, i) =>
          p.t < t0 || p.t > t1 ? null : (
            <span
              key={i}
              className="auto-pt"
              style={{ left: xOf(p.t), top: `${toY(def, paramAt(clip, def.id, p.t)) * 100}%`, ['--c' as string]: def.color }}
              title={`${def.label} ${Math.round(paramAt(clip, def.id, p.t) * 10) / 10}${def.unit} · drag to move · double-click to remove`}
              onPointerDown={(e) => onDown(e, i)}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onDoubleClick={(e) => removeAt(e, i)}
              data-testid="auto-point"
            />
          ),
        )}
    </div>
  );
}
