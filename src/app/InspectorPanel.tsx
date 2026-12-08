import { useState, type ReactNode } from 'react';
import { addPoint, evalEnvelope, removePoint, withEnvelope, withGainEnvelope } from '../core/envelope.ts';
import { addKey } from './Automation.tsx';
import { PARAMS, clampParam, clipTimeAt, clipTimeStart, paramAt, paramValue, withParam, type ParamDef } from '../core/params.ts';
import {
  clipTrackKind,
  getTransition,
  maxTransition,
  totalFrames,
  transitionOwner,
  withLinked,
  type Edge,
  type TransitionRef,
} from '../core/timeline.ts';
import { clipEnd, type Clip, type FocusClip, type MediaClip, type Project, type Transition, type TransitionType } from '../core/types.ts';
import { shortDuration, timecode } from './format.ts';
import { MAX_ZOOM, regionForZoom, zoomFor } from '../core/focus.ts';
import { Icon } from './icons.tsx';
import { TitleEditor } from './TitleEditor.tsx';
import { transitionLabel, transitionName } from './Timeline.tsx';

export const TRANSITION_TYPES: TransitionType[] = ['dissolve', 'dipBlack', 'dipWhite'];

interface Props {
  /** Project shown (may be a live preview while dragging). */
  project: Project;
  /** Last committed project. */
  committed: Project;
  projectName: string;
  /** The selected clip (or the picture clip of a selected linked pair). */
  clip: Clip | undefined;
  count: number;
  transition: TransitionRef | null;
  playhead: number;
  onPreviewClip(update: (c: Clip) => Clip, clipId: string): void;
  onCommitClip(update: (c: Clip) => Clip, clipId: string): void;
  /** Set or clear the transition at a clip edge (and linked clips). */
  onEdge(clipId: string, edge: Edge, type: TransitionType | null, duration: number): void;
  /** Live transition length while dragging its slider. */
  onPreviewEdge(clipId: string, edge: Edge, type: TransitionType, duration: number): void;
  onSelectTransition(ref: TransitionRef): void;
  onDeleteTransition(): void;
  onSettings(): void;
  onClose(): void;
}

/**
 * The docked Inspector: what's selected, and everything you can set on it.
 * Clips get Title / Transform / Composite / Audio / Transitions sections;
 * a selected transition gets its own editor.
 */
export function InspectorPanel(props: Props) {
  const { project, clip, transition } = props;
  let body: ReactNode;
  let title = 'Inspector';
  let subtitle = '';

  const t = transition ? getTransition(project, transition) : undefined;
  if (transition && t) {
    const owner = project.clips.find((c) => c.id === transition.clipId)!;
    const cut = transition.edge === 'in' && project.clips.some((o) => o.trackId === owner.trackId && clipEnd(o) === owner.start);
    title = transitionLabel(t.type, cut ? 'cut' : transition.edge);
    subtitle = `${cut ? 'Cut' : transition.edge === 'in' ? 'Clip start' : 'Clip end'} at ${timecode(
      transition.edge === 'in' ? owner.start : clipEnd(owner),
      project.fps,
    )}`;
    body = (
      <Section title="Transition">
        <TransitionEditor
          value={t}
          fps={project.fps}
          max={maxTransition(project, transition)}
          onChange={(type, d) => props.onEdge(transition.clipId, transition.edge, type, d)}
          onPreview={(type, d) => props.onPreviewEdge(transition.clipId, transition.edge, type, d)}
        />
        <button className="btn danger-btn" onClick={props.onDeleteTransition} data-testid="delete-transition">
          <Icon name="trash" size={14} /> Delete transition
        </button>
      </Section>
    );
  } else if (clip && clip.kind === 'focus') {
    title = 'Focus';
    subtitle = `${timecode(clip.start, project.fps)} – ${timecode(clipEnd(clip), project.fps)} · ${shortDuration(clip.duration, project.fps)}`;
    body = (
      <Section title="Focus">
        <FocusFields clip={clip} fps={project.fps} onPreview={props.onPreviewClip} onCommit={props.onCommitClip} />
      </Section>
    );
  } else if (clip) {
    const ids = withLinked(props.committed, [clip.id]);
    const clips = ids.map((id) => project.clips.find((c) => c.id === id)).filter((c): c is Clip => !!c);
    const picture = clips.find((c) => clipTrackKind(project, c) === 'video');
    const sound = clips.find((c) => clipTrackKind(project, c) === 'audio' && c.kind === 'media') as MediaClip | undefined;
    title = clip.kind === 'text' ? 'Title' : (project.media[clip.mediaId]?.name ?? 'Clip');
    subtitle = `${timecode(clip.start, project.fps)} – ${timecode(clipEnd(clip), project.fps)} · ${shortDuration(clip.duration, project.fps)}`;
    const params = (c: Clip, group: string) =>
      PARAMS.filter((d) => d.group === group).map((d) => (
        <ParamRow
          key={d.id}
          def={d}
          clip={c}
          playhead={props.playhead}
          onPreview={props.onPreviewClip}
          onCommit={props.onCommitClip}
        />
      ));
    body = (
      <>
        {clip.kind === 'text' && (
          <TitleEditor clip={clip} onPreview={props.onPreviewClip} onCommit={props.onCommitClip} />
        )}
        <Section title="Transitions">
          {(['in', 'out'] as const).map((edge) => (
            <EdgeCard
              key={edge}
              edge={edge}
              project={project}
              clip={clip}
              onAdd={(type) => props.onEdge(clip.id, edge, type, project.fps)}
              onRemove={() => props.onEdge(clip.id, edge, null, 0)}
              onSelect={props.onSelectTransition}
            />
          ))}
        </Section>
        {picture && <Section title="Transform">{params(picture, 'Transform')}</Section>}
        {picture && <Section title="Crop">{params(picture, 'Crop')}</Section>}
        {picture && <Section title="Composite">{params(picture, 'Composite')}</Section>}
        {sound && (
          <Section title="Audio">
            {params(sound, 'Audio')}
            <Keyframes clip={sound} fps={project.fps} playhead={props.playhead} onCommit={props.onCommitClip} />
          </Section>
        )}
      </>
    );
  } else {
    subtitle = props.count > 1 ? `${props.count} clips selected` : 'Nothing selected';
    const p = props.committed;
    body = (
      <Section title="Timeline">
        <dl className="insp-facts">
          <dt>Project</dt>
          <dd>{props.projectName}</dd>
          <dt>Format</dt>
          <dd>
            {p.width}×{p.height} · {p.fps} fps{' '}
            <button className="chip" onClick={props.onSettings}>
              Change
            </button>
          </dd>
          <dt>Length</dt>
          <dd>{timecode(totalFrames(p), p.fps)}</dd>
          <dt>Clips</dt>
          <dd>
            {p.clips.length} on {p.tracks.length} tracks
          </dd>
        </dl>
        <p className="insp-hint">
          Select a clip to edit its picture, sound and transitions, or select a transition on the timeline. Add
          transitions from the Transitions tab, or with Ctrl+T at the nearest cut.
        </p>
      </Section>
    );
  }

  return (
    <aside className="inspector-panel panel" aria-label="Inspector" data-testid="inspector">
      <header className="panel-head insp-head">
        <div className="insp-titles">
          <span className="insp-title">{title}</span>
          {subtitle && <span className="insp-meta">{subtitle}</span>}
        </div>
        <button className="icon-btn insp-close" onClick={props.onClose} title="Hide inspector">
          <Icon name="close" size={16} />
        </button>
      </header>
      <div className="insp-body">{body}</div>
    </aside>
  );
}

const FOCUS_MODES: { id: FocusClip['mode']; label: string }[] = [
  { id: 'zoom', label: 'Zoom' },
  { id: 'spotlight', label: 'Spotlight' },
  { id: 'both', label: 'Zoom + spotlight' },
];

/** Settings for a focus clip; the area itself is dragged in the viewer. */
function FocusFields(props: {
  clip: FocusClip;
  fps: number;
  onPreview(update: (c: Clip) => Clip, clipId: string): void;
  onCommit(update: (c: Clip) => Clip, clipId: string): void;
}) {
  const { clip, fps } = props;
  const set = (patch: Partial<FocusClip>) => (c: Clip) => (c.kind === 'focus' ? { ...c, ...patch } : c);
  const zoom = zoomFor(clip.region);
  const [drag, setDrag] = useState<{ zoom?: number; ease?: number; dim?: number }>({});
  const commit = (patch: Partial<FocusClip>) => {
    setDrag({});
    props.onCommit(set(patch), clip.id);
  };
  const zoomPatch = (z: number) => ({ region: regionForZoom(clip.region, z) });
  return (
    <>
      <p className="insp-hint focus-hint">
        Drag the box in the viewer to choose the area, and its corners to resize it. The viewer shows the whole frame
        while this is selected; play or deselect to see the result.
      </p>
      <div className="field">
        <span>Effect</span>
        <div className="segmented" role="radiogroup" aria-label="Focus effect">
          {FOCUS_MODES.map((m) => (
            <button
              key={m.id}
              role="radio"
              aria-checked={clip.mode === m.id}
              className={clip.mode === m.id ? 'on' : ''}
              onClick={() => commit({ mode: m.id })}
              data-testid={`focus-mode-${m.id}`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>
      {clip.mode !== 'spotlight' && (
        <div className="attr-row">
          <label htmlFor="focus-zoom">Zoom</label>
          <input
            id="focus-zoom"
            type="range"
            min={1}
            max={MAX_ZOOM}
            step={0.1}
            value={drag.zoom ?? zoom}
            onChange={(e) => {
              const z = Number(e.target.value);
              setDrag({ zoom: z });
              props.onPreview(set(zoomPatch(z)), clip.id);
            }}
            onPointerUp={(e) => commit(zoomPatch(Number((e.target as HTMLInputElement).value)))}
            onKeyUp={(e) => commit(zoomPatch(Number((e.target as HTMLInputElement).value)))}
          />
          <span className="attr-num">
            <input
              type="number"
              aria-label="Zoom (×)"
              min={1}
              max={MAX_ZOOM}
              step={0.1}
              value={Math.round((drag.zoom ?? zoom) * 10) / 10}
              onChange={(e) => e.target.value !== '' && commit(zoomPatch(Number(e.target.value)))}
            />
            <span className="attr-unit">×</span>
          </span>
        </div>
      )}
      <div className="attr-row">
        <label htmlFor="focus-ease">Ease in/out</label>
        <input
          id="focus-ease"
          type="range"
          min={0}
          max={Math.max(1, Math.floor(clip.duration / 2))}
          step={1}
          value={drag.ease ?? clip.ease}
          onChange={(e) => {
            const v = Number(e.target.value);
            setDrag({ ease: v });
            props.onPreview(set({ ease: v }), clip.id);
          }}
          onPointerUp={(e) => commit({ ease: Number((e.target as HTMLInputElement).value) })}
          onKeyUp={(e) => commit({ ease: Number((e.target as HTMLInputElement).value) })}
        />
        <span className="attr-num">
          <input
            type="number"
            aria-label="Ease (frames)"
            min={0}
            value={drag.ease ?? clip.ease}
            onChange={(e) => e.target.value !== '' && commit({ ease: Math.max(0, Math.round(Number(e.target.value))) })}
          />
          <span className="attr-unit">fr</span>
        </span>
        <span className="attr-unit secs">{((drag.ease ?? clip.ease) / fps).toFixed(2)}s</span>
      </div>
      {clip.mode !== 'zoom' && (
        <div className="attr-row">
          <label htmlFor="focus-dim">Dim</label>
          <input
            id="focus-dim"
            type="range"
            min={0}
            max={100}
            step={1}
            value={Math.round((drag.dim ?? clip.dim) * 100)}
            onChange={(e) => {
              const v = Number(e.target.value) / 100;
              setDrag({ dim: v });
              props.onPreview(set({ dim: v }), clip.id);
            }}
            onPointerUp={(e) => commit({ dim: Number((e.target as HTMLInputElement).value) / 100 })}
            onKeyUp={(e) => commit({ dim: Number((e.target as HTMLInputElement).value) / 100 })}
          />
          <span className="attr-num">
            <input
              type="number"
              aria-label="Dim (%)"
              min={0}
              max={100}
              value={Math.round((drag.dim ?? clip.dim) * 100)}
              onChange={(e) => e.target.value !== '' && commit({ dim: Math.max(0, Math.min(1, Number(e.target.value) / 100)) })}
            />
            <span className="attr-unit">%</span>
          </span>
        </div>
      )}
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="insp-section" open>
      <summary>{title}</summary>
      <div className="insp-section-body">{children}</div>
    </details>
  );
}

/** A clip's start or end: its transition, or buttons to add one. */
function EdgeCard(props: {
  edge: Edge;
  project: Project;
  clip: Clip;
  onAdd(type: TransitionType): void;
  onRemove(): void;
  onSelect(ref: TransitionRef): void;
}) {
  const { edge, project, clip } = props;
  const ref = transitionOwner(project, clip.id, edge);
  const t = ref ? getTransition(project, ref) : undefined;
  const cut = !!ref && (ref.clipId !== clip.id || project.clips.some((o) => o.trackId === clip.trackId && clipEnd(o) === clip.start && edge === 'in'));
  const where = edge === 'in' ? 'Start' : 'End';
  return (
    <div className="edge-card" data-testid={`edge-${edge}`}>
      <div className="edge-card-head">
        <span className="edge-where">{where}</span>
        <span className="edge-kind">{cut ? 'cut with the neighbouring clip' : edge === 'in' ? 'clip start' : 'clip end'}</span>
      </div>
      {t && ref ? (
        <div className="edge-current">
          <button className="edge-chip" onClick={() => props.onSelect(ref)} title="Edit this transition">
            <TransitionSwatch type={t.type} />
            <span>{transitionLabel(t.type, cut ? 'cut' : edge)}</span>
            <span className="edge-dur">{(t.duration / project.fps).toFixed(2)}s</span>
          </button>
          <button className="flag" title="Remove transition" onClick={props.onRemove}>
            <Icon name="close" size={11} />
          </button>
        </div>
      ) : (
        <div className="edge-add">
          {TRANSITION_TYPES.map((type) => (
            <button
              key={type}
              className="chip"
              onClick={() => props.onAdd(type)}
              title={`Add ${transitionLabel(type, cut ? 'cut' : edge)}`}
              data-testid={`add-${edge}-${type}`}
            >
              <TransitionSwatch type={type} /> {transitionLabel(type, cut ? 'cut' : edge)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function TransitionSwatch({ type }: { type: TransitionType }) {
  return <span className={`trans-swatch t-${type}`} aria-hidden="true" />;
}

function TransitionEditor(props: {
  value: Transition;
  fps: number;
  max: number;
  onChange(type: TransitionType, duration: number): void;
  onPreview(type: TransitionType, duration: number): void;
}) {
  const { value, fps } = props;
  const [drag, setDrag] = useState<number | null>(null);
  const d = drag ?? value.duration;
  const max = Math.max(2, props.max);
  const commit = (n: number) => {
    setDrag(null);
    props.onChange(value.type, Math.max(2, Math.min(max, n)));
  };
  return (
    <>
      <div className="field">
        <span>Type</span>
        <div className="segmented" role="radiogroup" aria-label="Transition type">
          {TRANSITION_TYPES.map((type) => (
            <button
              key={type}
              role="radio"
              aria-checked={value.type === type}
              className={value.type === type ? 'on' : ''}
              onClick={() => props.onChange(type, value.duration)}
            >
              <TransitionSwatch type={type} />
              {transitionName(type)}
            </button>
          ))}
        </div>
      </div>
      <div className="attr-row">
        <label htmlFor="trans-duration">Duration</label>
        <input
          id="trans-duration"
          type="range"
          min={2}
          max={max}
          step={1}
          value={d}
          onChange={(e) => {
            const n = Number(e.target.value);
            setDrag(n);
            props.onPreview(value.type, n);
          }}
          onPointerUp={() => drag !== null && commit(drag)}
          onKeyUp={() => drag !== null && commit(drag)}
          data-testid="trans-duration"
        />
        <span className="attr-num">
          <input
            type="number"
            aria-label="Duration (frames)"
            min={2}
            max={max}
            value={d}
            onChange={(e) => {
              if (e.target.value === '') return;
              const n = Math.max(2, Math.min(max, Number(e.target.value)));
              setDrag(n);
              props.onPreview(value.type, n);
            }}
            onBlur={() => drag !== null && commit(drag)}
            onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
            data-testid="trans-frames"
          />
          <span className="attr-unit">fr</span>
        </span>
        <span className="attr-unit secs">{(d / fps).toFixed(2)}s</span>
      </div>
    </>
  );
}

function ParamRow(props: {
  def: ParamDef;
  clip: Clip;
  /** Timeline playhead: keyframes are added and edited here. */
  playhead: number;
  onPreview(update: (c: Clip) => Clip, clipId: string): void;
  onCommit(update: (c: Clip) => Clip, clipId: string): void;
}) {
  const { def, clip, playhead } = props;
  const inClip = playhead >= clip.start && playhead < clipEnd(clip);
  const t = clipTimeAt(clip, playhead);
  const pts = clip.envelopes?.[def.id] ?? [];
  const keyHere = inClip && pts.some((p) => p.t === t);
  // With keyframes (except volume, whose keyframes ride on its level), the
  // slider shows and sets the value at the playhead, adding a keyframe there.
  const keyedValue = def.envelope === 'absolute' && pts.length > 0;
  const value = keyedValue ? paramAt(clip, def.id, inClip ? t : clipTimeStart(clip)) : paramValue(clip, def.id);
  const [dragging, setDragging] = useState<number | null>(null);
  const shown = dragging ?? value;
  const set = (v: number) => (c: Clip) =>
    keyedValue ? withEnvelope(c, def.id, addPoint(c.envelopes?.[def.id], t, clampParam(def.id, v))) : withParam(c, def.id, v);
  const commit = (v: number) => {
    setDragging(null);
    props.onCommit(set(v), clip.id);
  };
  const toggleKey = () =>
    props.onCommit(
      (c) =>
        keyHere
          ? withEnvelope(c, def.id, (c.envelopes?.[def.id] ?? []).filter((p) => p.t !== t))
          : addKey(c, def, t),
      clip.id,
    );
  const id = `attr-${def.id}`;
  const disabled = keyedValue && !inClip;
  return (
    <div className="attr-row keyed-row">
      <label htmlFor={id}>{def.label}</label>
      <input
        id={id}
        type="range"
        min={def.min}
        max={def.max}
        step={def.step}
        value={shown}
        disabled={disabled}
        onChange={(e) => {
          const v = Number(e.target.value);
          setDragging(v);
          props.onPreview(set(v), clip.id);
        }}
        // Only when the slider moved (key-ups like releasing Ctrl+Z must not record a step).
        onPointerUp={() => dragging !== null && commit(dragging)}
        onKeyUp={() => dragging !== null && commit(dragging)}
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
          disabled={disabled}
          value={Math.round(shown * 10) / 10}
          onChange={(e) => {
            if (e.target.value === '') return;
            const v = clampParam(def.id, Number(e.target.value));
            setDragging(v);
            props.onPreview(set(v), clip.id);
          }}
          onBlur={() => dragging !== null && commit(dragging)}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />
        <span className="attr-unit">{def.unit}</span>
      </span>
      <button
        className={`kf-btn${keyHere ? ' on' : pts.length ? ' has' : ''}`}
        title={
          !inClip
            ? 'Move the playhead over this clip to add a keyframe'
            : keyHere
              ? `Remove the ${def.label} keyframe at the playhead`
              : `Add a ${def.label} keyframe at the playhead`
        }
        disabled={!inClip}
        onClick={toggleKey}
        aria-pressed={keyHere}
        data-testid={`kf-${def.id}`}
      >
        ◆
      </button>
      <button
        className="flag"
        title={pts.length ? `Reset to ${def.default}${def.unit} and clear keyframes` : `Reset to ${def.default}${def.unit}`}
        disabled={value === def.default && pts.length === 0}
        onClick={() => props.onCommit((c) => withEnvelope(withParam(c, def.id, def.default), def.id, []), clip.id)}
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
