import { useState } from 'react';
import { addPoint, evalEnvelope, removePoint, withGainEnvelope } from '../core/envelope.ts';
import { clipTrackKind } from '../core/timeline.ts';
import { PARAMS, paramValue, withParam, type ParamDef } from '../core/params.ts';
import { clipEnd, type Clip, type MediaClip, type Project } from '../core/types.ts';
import { timecode } from './format.ts';
import { Icon } from './icons.tsx';

interface Props {
  /** Project shown (may be a live preview while dragging a slider). */
  project: Project;
  /** Clips being edited: a clip and its linked partner, if any. */
  clipIds: string[];
  playhead: number;
  /** Show an uncommitted change (slider drag). */
  onPreview(update: (c: Clip) => Clip, clipId: string): void;
  /** Make a change undoable (slider release, button). */
  onCommit(update: (c: Clip) => Clip, clipId: string): void;
  onClose(): void;
}

/**
 * The clip attributes drawer: every parameter from the registry for the
 * selected clip (and its linked sound), with sliders, numbers and resets.
 * Audio volume can also be keyframed here.
 */
export function AttributesDrawer(props: Props) {
  const clips = props.clipIds.map((id) => props.project.clips.find((c) => c.id === id)).filter((c): c is Clip => !!c);
  const picture = clips.find((c) => clipTrackKind(props.project, c) === 'video');
  const sound = clips.find((c) => clipTrackKind(props.project, c) === 'audio' && c.kind === 'media') as
    | MediaClip
    | undefined;
  const first = picture ?? sound;
  const name = !first ? '' : first.kind === 'text' ? 'Title' : (props.project.media[first.mediaId]?.name ?? 'Clip');

  const groups = (c: Clip, appliesTo: ParamDef['appliesTo']) => {
    const defs = PARAMS.filter((d) => d.appliesTo === appliesTo);
    return [...new Set(defs.map((d) => d.group))].map((g) => ({ group: g, defs: defs.filter((d) => d.group === g), clip: c }));
  };

  return (
    <aside className="attrs" aria-label="Clip attributes" data-testid="attributes">
      <header className="attrs-head">
        <div>
          <h2>Attributes</h2>
          <span className="attrs-clip">{name}</span>
        </div>
        <button className="icon-btn" onClick={props.onClose} title="Close">
          <Icon name="close" />
        </button>
      </header>
      <div className="attrs-body">
        {clips.length === 0 && <p className="export-note">Select a clip to see its attributes.</p>}
        {picture &&
          groups(picture, 'picture').map(({ group, defs, clip }) => (
            <section key={group} className="attrs-group">
              <h3>{group}</h3>
              {defs.map((d) => (
                <ParamRow key={d.id} def={d} clip={clip} onPreview={props.onPreview} onCommit={props.onCommit} />
              ))}
            </section>
          ))}
        {sound && (
          <section className="attrs-group">
            <h3>Audio</h3>
            {PARAMS.filter((d) => d.appliesTo === 'sound').map((d) => (
              <ParamRow key={d.id} def={d} clip={sound} onPreview={props.onPreview} onCommit={props.onCommit} />
            ))}
            <Keyframes clip={sound} fps={props.project.fps} playhead={props.playhead} onCommit={props.onCommit} />
          </section>
        )}
        <p className="attrs-note">
          Volume keyframes are also on the timeline: select an audio clip, double-click its yellow line to add one, drag
          to move, double-click to remove. Keyframes for picture attributes and playback speed are planned.
        </p>
      </div>
    </aside>
  );
}

function ParamRow(props: {
  def: ParamDef;
  clip: Clip;
  onPreview(update: (c: Clip) => Clip, clipId: string): void;
  onCommit(update: (c: Clip) => Clip, clipId: string): void;
}) {
  const { def, clip } = props;
  const value = paramValue(clip, def.id);
  const [dragging, setDragging] = useState<number | null>(null);
  const shown = dragging ?? value;
  const set = (v: number) => (c: Clip) => withParam(c, def.id, v);
  const commit = (v: number) => {
    setDragging(null);
    props.onCommit(set(v), clip.id);
  };
  const id = `attr-${def.id}`;
  return (
    <div className="attr-row">
      <label htmlFor={id}>{def.label}</label>
      <input
        id={id}
        type="range"
        min={def.min}
        max={def.max}
        step={def.step}
        value={shown}
        onChange={(e) => {
          const v = Number(e.target.value);
          setDragging(v);
          props.onPreview(set(v), clip.id);
        }}
        onPointerUp={(e) => commit(Number((e.target as HTMLInputElement).value))}
        onKeyUp={(e) => commit(Number((e.target as HTMLInputElement).value))}
        onBlur={() => dragging !== null && commit(dragging)}
        data-testid={`attr-${def.id}`}
      />
      <span className="attr-num">
        <input
          type="number"
          aria-label={`${def.label} (${def.unit})`}
          min={def.min}
          max={def.max}
          step={def.step}
          value={Math.round(shown * 10) / 10}
          onChange={(e) => e.target.value !== '' && commit(Number(e.target.value))}
        />
        <span className="attr-unit">{def.unit}</span>
      </span>
      <button
        className="flag"
        title={`Reset to ${def.default}${def.unit}`}
        disabled={value === def.default}
        onClick={() => commit(def.default)}
      >
        ↺
      </button>
    </div>
  );
}

function Keyframes(props: {
  clip: MediaClip;
  fps: number;
  playhead: number;
  onCommit(update: (c: Clip) => Clip, clipId: string): void;
}) {
  const { clip, fps, playhead } = props;
  const pts = clip.envelopes?.gain ?? [];
  const base = clip.attrs?.gain ?? 0;
  const inClip = playhead >= clip.start && playhead < clipEnd(clip);
  const srcAtPlayhead = clip.sourceIn + (playhead - clip.start);
  const timelineFrame = (t: number) => clip.start + (t - clip.sourceIn);
  const update = (fn: (p: typeof pts) => typeof pts) => props.onCommit((c) => withGainEnvelope(c, fn(c.envelopes?.gain ?? [])), clip.id);
  return (
    <div className="keyframes">
      <div className="keyframes-head">
        <span>Volume keyframes</span>
        <button
          className="chip"
          disabled={!inClip}
          title={inClip ? 'Add a keyframe at the playhead' : 'Move the playhead over this clip to add a keyframe'}
          onClick={() => update((p) => addPoint(p, srcAtPlayhead, evalEnvelope(p, srcAtPlayhead, 0)))}
          data-testid="add-keyframe"
        >
          <Icon name="plus" size={12} /> At playhead
        </button>
        {pts.length > 0 && (
          <button className="chip" onClick={() => update(() => [])}>
            Clear
          </button>
        )}
      </div>
      {pts.length === 0 ? (
        <p className="attrs-note">No keyframes: the volume is constant.</p>
      ) : (
        <ul className="keyframe-list">
          {pts.map((p, i) => (
            <li key={`${p.t}-${i}`}>
              <span className="kf-time">{timecode(timelineFrame(p.t), fps)}</span>
              <input
                type="number"
                step={0.5}
                aria-label="Keyframe level (dB)"
                value={Math.round((base + p.v) * 10) / 10}
                onChange={(e) => {
                  if (e.target.value === '') return;
                  const v = Number(e.target.value) - base;
                  update((ps) => ps.map((q, j) => (j === i ? { ...q, v } : q)));
                }}
              />
              <span className="attr-unit">dB</span>
              <button className="flag" title="Remove keyframe" onClick={() => update((ps) => removePoint(ps, i))}>
                <Icon name="close" size={11} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
