import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { clipTrackKind, editPoints, moveClips, snapFrame, totalFrames, trimClip } from '../core/timeline.ts';
import { clipEnd, type Clip, type Project, type Track } from '../core/types.ts';
import { transitionWindow } from '../core/compose.ts';
import { timecode } from './format.ts';
import { Icon } from './icons.tsx';

export const TRACK_H = 58;
const RULER_H = 28;
const SNAP_PX = 10;
const DRAG_START_PX = 4;

interface Props {
  /** Project to display (may be an uncommitted drag preview). */
  project: Project;
  /** Last committed project; drags are computed from this. */
  base: Project;
  selection: string[];
  zoom: number;
  playhead: number;
  playing: boolean;
  snapping: boolean;
  onSeek(frame: number): void;
  onSelect(ids: string[]): void;
  onPreview(p: Project | null): void;
  onCommitPreview(): void;
  onTrackChange(id: string, patch: Partial<Pick<Track, 'muted' | 'solo' | 'hidden'>>): void;
  onRemoveTrack(id: string): void;
}

type DragMode = 'move' | 'trimStart' | 'trimEnd';

interface Drag {
  mode: DragMode;
  clip: Clip;
  ids: string[];
  x0: number;
  y0: number;
  moved: boolean;
  pointerId: number;
  additive: boolean;
}

export function Timeline(props: Props) {
  const { project, base, selection, zoom, playhead, playing, snapping } = props;
  const scrollRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<Drag | null>(null);
  /** A touch that started on an unselected clip; a tap (no movement) selects it. */
  const tapRef = useRef<{ id: number; x: number; y: number; clipId: string } | null>(null);
  const [snapLine, setSnapLine] = useState<number | null>(null);
  const [headW, setHeadW] = useState(88);

  const total = totalFrames(project);
  const contentFrames = total + Math.ceil(400 / zoom);
  const width = contentFrames * zoom;
  const selected = useMemo(() => new Set(selection), [selection]);

  // Track header width comes from CSS so it can shrink on phones.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const read = () => {
      const v = parseFloat(getComputedStyle(el).getPropertyValue('--head-w'));
      if (!Number.isNaN(v)) setHeadW(v);
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Keep the playhead in view during playback.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !playing) return;
    const x = playhead * zoom;
    const view = el.clientWidth - headW;
    if (x < el.scrollLeft || x > el.scrollLeft + view - 24) el.scrollLeft = Math.max(0, x - view * 0.25);
  }, [playhead, playing, zoom, headW]);

  const frameFromClientX = (clientX: number): number => {
    const el = scrollRef.current!;
    const rect = el.getBoundingClientRect();
    return (clientX - rect.left - headW + el.scrollLeft) / zoom;
  };

  // -- ruler scrubbing -------------------------------------------------------

  const onRulerDown = (e: RPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    props.onSeek(Math.round(frameFromClientX(e.clientX)));
  };
  const onRulerMove = (e: RPointerEvent<HTMLDivElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    props.onSeek(Math.round(frameFromClientX(e.clientX)));
  };

  // -- clip drag -------------------------------------------------------------

  const onClipDown = (e: RPointerEvent<HTMLDivElement>, clip: Clip) => {
    if (e.button !== 0) return;
    const isSel = selected.has(clip.id);
    // On touch, an unselected clip lets the timeline scroll; a tap selects it first.
    if (e.pointerType !== 'mouse' && !isSel) {
      tapRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY, clipId: clip.id };
      e.stopPropagation();
      return;
    }
    e.stopPropagation();
    const target = e.target as HTMLElement;
    const handle = target.dataset.handle as DragMode | undefined;
    const rect = e.currentTarget.getBoundingClientRect();
    const edge = Math.min(10, rect.width / 4);
    let mode: DragMode = handle ?? 'move';
    if (!handle && e.pointerType === 'mouse') {
      if (e.clientX - rect.left < edge) mode = 'trimStart';
      else if (rect.right - e.clientX < edge) mode = 'trimEnd';
    }
    const additive = e.shiftKey || e.metaKey || e.ctrlKey;
    const ids = mode === 'move' && isSel ? selection : [clip.id];
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { mode, clip, ids, x0: e.clientX, y0: e.clientY, moved: false, pointerId: e.pointerId, additive };
  };

  const onClipMove = (e: RPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const dx = e.clientX - d.x0;
    const dy = e.clientY - d.y0;
    if (!d.moved && Math.abs(dx) < DRAG_START_PX && Math.abs(dy) < DRAG_START_PX) return;
    if (!d.moved) {
      d.moved = true;
      if (!selected.has(d.clip.id)) props.onSelect(d.ids);
    }
    const threshold = SNAP_PX / zoom;
    const points = snapping ? [...editPoints(base, d.ids), Math.round(playhead)] : [];
    const c = d.clip;
    let snapped: number | null = null;

    if (d.mode === 'move') {
      let delta = Math.round(dx / zoom);
      if (snapping) {
        const s0 = snapFrame(c.start + delta, points, threshold);
        const e0 = snapFrame(clipEnd(c) + delta, points, threshold);
        const ds = s0 - (c.start + delta);
        const de = e0 - (clipEnd(c) + delta);
        if (ds !== 0 && (de === 0 || Math.abs(ds) <= Math.abs(de))) {
          delta += ds;
          snapped = s0;
        } else if (de !== 0) {
          delta += de;
          snapped = e0;
        } else if (points.includes(c.start + delta)) snapped = c.start + delta;
      }
      const trackDelta = Math.round(dy / TRACK_H);
      props.onPreview(moveClips(base, d.ids, delta, trackDelta));
    } else {
      const edgeFrame = d.mode === 'trimStart' ? c.start : clipEnd(c);
      let f = Math.round(edgeFrame + dx / zoom);
      if (snapping) {
        const sf = snapFrame(f, points, threshold);
        if (sf !== f || points.includes(f)) snapped = sf;
        f = sf;
      }
      props.onPreview(trimClip(base, c.id, d.mode === 'trimStart' ? 'start' : 'end', f));
    }
    setSnapLine(snapped);
  };

  const onClipUp = (e: RPointerEvent<HTMLDivElement>, clip: Clip) => {
    const tap = tapRef.current;
    if (tap && tap.id === e.pointerId) {
      tapRef.current = null;
      if (tap.clipId === clip.id && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 10) props.onSelect([clip.id]);
      return;
    }
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    dragRef.current = null;
    setSnapLine(null);
    if (d.moved) {
      props.onCommitPreview();
      return;
    }
    if (d.additive) {
      props.onSelect(selected.has(clip.id) ? selection.filter((x) => x !== clip.id) : [...selection, clip.id]);
    } else props.onSelect([clip.id]);
  };

  const onClipCancel = () => {
    tapRef.current = null; // the browser took the touch for scrolling
    if (!dragRef.current) return;
    dragRef.current = null;
    setSnapLine(null);
    props.onPreview(null);
  };

  // Clicks on clips are handled by the pointer handlers; keep them off the lane.
  const onClipClick = (e: React.MouseEvent) => e.stopPropagation();

  const onLaneClick = (e: React.MouseEvent) => {
    props.onSelect([]);
    props.onSeek(Math.round(frameFromClientX(e.clientX)));
  };

  // -- ruler ticks -----------------------------------------------------------

  const ticks = useMemo(() => {
    const fps = project.fps;
    const steps = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1800, 3600].map((s) => s * fps);
    const minorPx = 9;
    const major = steps.find((s) => s * zoom >= 90) ?? steps[steps.length - 1];
    const minorCandidates = [1, 2, 5, 10, 15, 30].map((s) => (s <= fps ? s : s)).concat(steps);
    const minor = minorCandidates.find((s) => s * zoom >= minorPx && major % s === 0) ?? major;
    const out: { f: number; major: boolean }[] = [];
    for (let f = 0; f <= contentFrames; f += minor) out.push({ f, major: f % major === 0 });
    return out;
  }, [zoom, contentFrames, project.fps]);

  return (
    <div className="timeline" ref={scrollRef} data-testid="timeline">
      <div className="tl-inner" style={{ width: width + headW }}>
        <div className="tl-ruler-row" style={{ height: RULER_H }}>
          <div className="tl-corner">{timecode(playhead, project.fps).slice(3)}</div>
          <div
            className="tl-ruler"
            style={{ width }}
            onPointerDown={onRulerDown}
            onPointerMove={onRulerMove}
            data-testid="ruler"
          >
            {ticks.map((t) => (
              <div
                key={t.f}
                className={t.major ? 'tick major' : 'tick'}
                style={{ transform: `translateX(${t.f * zoom}px)` }}
              >
                {t.major && <span>{timecode(t.f, project.fps).slice(3, 8)}</span>}
              </div>
            ))}
          </div>
        </div>

        {project.tracks.map((t) => (
          <div className={`tl-row kind-${t.kind}`} key={t.id} style={{ height: TRACK_H }} data-track={t.name}>
            <div className="tl-head">
              <span className="tl-name">{t.name}</span>
              <div className="tl-flags">
                <button
                  className={t.muted ? 'flag on' : 'flag'}
                  title={t.muted ? 'Unmute track' : 'Mute track'}
                  aria-pressed={t.muted}
                  onClick={() => props.onTrackChange(t.id, { muted: !t.muted })}
                >
                  M
                </button>
                <button
                  className={t.solo ? 'flag on solo' : 'flag'}
                  title={t.solo ? 'Unsolo track' : 'Solo track'}
                  aria-pressed={t.solo}
                  onClick={() => props.onTrackChange(t.id, { solo: !t.solo })}
                >
                  S
                </button>
                {t.kind === 'video' && (
                  <button
                    className={t.hidden ? 'flag on' : 'flag'}
                    title={t.hidden ? 'Show track' : 'Hide track'}
                    aria-pressed={t.hidden}
                    onClick={() => props.onTrackChange(t.id, { hidden: !t.hidden })}
                  >
                    <Icon name={t.hidden ? 'eyeOff' : 'eye'} size={13} />
                  </button>
                )}
                <button className="flag del" title="Remove track" onClick={() => props.onRemoveTrack(t.id)}>
                  <Icon name="close" size={12} />
                </button>
              </div>
            </div>
            <div className={t.hidden ? 'tl-lane hidden' : 'tl-lane'} style={{ width }} onClick={onLaneClick}>
              {project.clips
                .filter((c) => c.trackId === t.id)
                .map((c) => (
                  <ClipView
                    key={c.id}
                    clip={c}
                    project={project}
                    zoom={zoom}
                    selected={selected.has(c.id)}
                    onPointerDown={(e) => onClipDown(e, c)}
                    onPointerMove={onClipMove}
                    onPointerUp={(e) => onClipUp(e, c)}
                    onPointerCancel={onClipCancel}
                    onLostPointerCapture={onClipCancel}
                    onClick={onClipClick}
                  />
                ))}
            </div>
          </div>
        ))}

        {snapLine !== null && <div className="tl-snap" style={{ left: headW + snapLine * zoom }} />}
        <div className="tl-playhead" style={{ transform: `translateX(${headW + playhead * zoom}px)` }} />
      </div>
    </div>
  );
}

interface ClipViewProps {
  clip: Clip;
  project: Project;
  zoom: number;
  selected: boolean;
  onPointerDown(e: RPointerEvent<HTMLDivElement>): void;
  onPointerMove(e: RPointerEvent<HTMLDivElement>): void;
  onPointerUp(e: RPointerEvent<HTMLDivElement>): void;
  onPointerCancel(): void;
  onLostPointerCapture(): void;
  onClick(e: React.MouseEvent): void;
}

function ClipView({ clip, project, zoom, selected, ...h }: ClipViewProps) {
  const kind = clip.kind === 'text' ? 'text' : clipTrackKind(project, clip) === 'audio' ? 'audio' : 'video';
  const label = clip.kind === 'text' ? clip.text : (project.media[clip.mediaId]?.name ?? 'Missing media');
  const win = transitionWindow(project, clip);
  const hue = clip.kind === 'media' ? project.media[clip.mediaId]?.source : undefined;
  const swatch =
    hue && hue.type === 'synthetic' && kind === 'video' ? `hsl(${hue.preset.hue} 55% 50%)` : undefined;
  return (
    <div
      className={`clip clip-${kind}${selected ? ' selected' : ''}`}
      style={{ transform: `translateX(${clip.start * zoom}px)`, width: Math.max(2, clip.duration * zoom) }}
      data-testid="clip"
      data-clip-id={clip.id}
      aria-label={label}
      {...h}
    >
      {swatch && <span className="clip-swatch" style={{ background: swatch }} />}
      <span className="clip-label">{label}</span>
      {kind === 'audio' && <span className="clip-wave" />}
      {win && clip.transitionIn && (
        <span
          className={`clip-trans t-${clip.transitionIn.type}`}
          style={{ left: (win.start - clip.start) * zoom, width: (win.end - win.start) * zoom }}
          title={transitionName(clip.transitionIn.type)}
        />
      )}
      {selected && (
        <>
          <span className="clip-handle start" data-handle="trimStart" />
          <span className="clip-handle end" data-handle="trimEnd" />
        </>
      )}
    </div>
  );
}

export function transitionName(t: string): string {
  return t === 'dissolve' ? 'Cross dissolve' : t === 'dipBlack' ? 'Dip to black' : 'Dip to white';
}
