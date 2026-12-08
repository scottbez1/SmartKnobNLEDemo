import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type DragEvent as RDragEvent,
  type PointerEvent as RPointerEvent,
} from 'react';
import { outTransitionWindow, previousAdjacent, transitionWindow } from '../core/compose.ts';
import {
  clipTrackKind,
  editPoints,
  getTransition,
  setEdgeTransition,
  type TransitionRef,
  moveClips,
  placeMedia,
  snapFrame,
  totalFrames,
  trimClip,
  trimLinked,
  withLinked,
} from '../core/timeline.ts';
import { clipEnd, type Clip, type FocusClip, type MediaClip, type MediaInfo, type Project, type Track } from '../core/types.ts';
import { zoomFor } from '../core/focus.ts';
import { thumbAt, visuals, type MediaVisuals } from '../media/visuals.ts';
import { addPoint, dbToGain, evalEnvelope, movePoint, removePoint, withGainEnvelope } from '../core/envelope.ts';
import { withParam, type ParamId } from '../core/params.ts';
import { AutomationRow } from './Automation.tsx';
import { timecode } from './format.ts';
import { Icon } from './icons.tsx';

export const TRACK_H = 58;
const RULER_H = 30;
const SNAP_PX = 10;
const DRAG_START_PX = 4;
const TAP_PX = 10;
/** Below this width a clip's trim handles sit outside it, so the clip itself can still be moved. */
const NARROW_CLIP_PX = 72;

export type Tool = 'select' | 'blade';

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
  linked: boolean;
  tool: Tool;
  onSeek(frame: number): void;
  /** Request a new zoom (px per frame); the caller clamps it. */
  onZoom(zoom: number): void;
  /** Select clips (the caller adds linked partners). */
  onSelect(ids: string[]): void;
  onBlade(clipId: string, frame: number): void;
  onPreview(p: Project | null): void;
  onCommitPreview(): void;
  onTrackChange(id: string, patch: Partial<Pick<Track, 'muted' | 'solo' | 'hidden' | 'snap'>>): void;
  /** View-only track changes (automation area open, which curves): not undoable. */
  onTrackView(id: string, patch: Partial<Pick<Track, 'expanded' | 'lanes'>>): void;
  onRemoveTrack(id: string): void;
  /** Add a track of the same kind next to `id`. */
  onInsertTrack(id: string, where: 'above' | 'below'): void;
  /** Move a track to position `to` among tracks of its kind (0 = top). */
  onMoveTrack(id: string, to: number): void;
  selectedTransition: TransitionRef | null;
  onSelectTransition(ref: TransitionRef | null): void;
  /** A media bin item being dragged; dropping it on the timeline places it. */
  dragMedia: MediaInfo | null;
  /** Files dropped on the timeline, at a frame and (if over one) a track. */
  onDropFiles(files: File[], frame: number, trackId: string | undefined): void;
}

/** Where a drag from outside the timeline would land. */
interface DropSpot {
  frame: number;
  trackId: string | undefined;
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
  /** Last track offset while over a track row (kept while over an automation area). */
  trackDelta?: number;
}

/** Dragging a track header to reorder tracks. */
interface TrackDrag {
  id: string;
  pointerId: number;
  y0: number;
  moved: boolean;
  /** Drop position among tracks of the same kind, and where to draw the line. */
  to?: number;
  line?: { trackId: string; below: boolean };
}

interface Tap {
  id: number;
  x: number;
  y: number;
  clipId: string;
  additive: boolean;
}

export function Timeline(props: Props) {
  const { project, base, selection, zoom, playhead, playing, snapping, tool } = props;
  const scrollRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<Drag | null>(null);
  const tapRef = useRef<Tap | null>(null);
  /** When a clip last handled a pointer-up; the click that follows can land on the lane. */
  const clipUpAt = useRef({ t: 0, x: 0, y: 0 });
  const [snapLine, setSnapLine] = useState<number | null>(null);
  const [bladeHover, setBladeHover] = useState<number | null>(null);
  const [headW, setHeadW] = useState(120);
  /** Clips whose full source length is shown as a ghost while trimming. */
  const [trimGhost, setTrimGhost] = useState<string[] | null>(null);
  /** Which curve is being edited in each track's automation area. */
  const [activeLane, setActiveLane] = useState<Record<string, ParamId>>({});
  // Re-render as thumbnails and waveforms arrive.
  useSyncExternalStore(visuals.subscribe, visuals.getVersion);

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

  // -- zoom: pinch, trackpad and Ctrl+wheel ----------------------------------

  /** Frame to keep under a screen x after the next zoom change. */
  const zoomAnchor = useRef<{ frame: number; offset: number } | null>(null);
  const live = useRef({ zoom, playhead, headW, onZoom: props.onZoom, cancel: () => {} });
  live.current = { zoom, playhead, headW, onZoom: props.onZoom, cancel: () => (onTapCancel(), cancelDrag()) };
  const prevZoom = useRef(zoom);

  useLayoutEffect(() => {
    const el = scrollRef.current;
    const before = prevZoom.current;
    prevZoom.current = zoom;
    if (!el || before === zoom) return;
    let anchor = zoomAnchor.current;
    zoomAnchor.current = null;
    if (!anchor) {
      // Buttons, slider, keys: keep the playhead where it is on screen if visible.
      const offset = playhead * before - el.scrollLeft;
      const view = el.clientWidth - headW;
      anchor = { frame: playhead, offset: offset >= 0 && offset <= view ? offset : view / 2 };
    }
    el.scrollLeft = Math.max(0, anchor.frame * zoom - anchor.offset);
  }, [zoom]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const at = (clientX: number) => {
      const rect = el.getBoundingClientRect();
      const offset = clientX - rect.left - live.current.headW;
      return { frame: (offset + el.scrollLeft) / live.current.zoom, offset };
    };
    const zoomTo = (z: number, clientX: number) => {
      zoomAnchor.current = at(clientX);
      live.current.onZoom(z);
    };

    let pinch: { d0: number; z0: number } | null = null;
    const dist = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const mid = (t: TouchList) => (t[0].clientX + t[1].clientX) / 2;
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 2) return;
      e.preventDefault();
      live.current.cancel(); // a second finger ends any clip drag
      pinch = { d0: Math.max(10, dist(e.touches)), z0: live.current.zoom };
    };
    const onTouchMove = (e: TouchEvent) => {
      if (!pinch || e.touches.length !== 2) return;
      e.preventDefault();
      zoomTo(pinch.z0 * (dist(e.touches) / pinch.d0), mid(e.touches));
    };
    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) pinch = null;
    };
    // Trackpad pinch arrives as Ctrl+wheel in most browsers.
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      zoomTo(live.current.zoom * Math.exp(-e.deltaY * 0.01), e.clientX);
    };
    // Safari's own gesture events (trackpad pinch on macOS; also fired on iOS).
    let gz0 = 0;
    const onGestureStart = (e: Event) => {
      e.preventDefault();
      gz0 = live.current.zoom;
    };
    const onGestureChange = (e: Event) => {
      e.preventDefault();
      if (pinch) return; // iOS: the touch handlers already zoom
      const g = e as Event & { scale: number; clientX: number };
      zoomTo(gz0 * g.scale, g.clientX);
    };
    const opts = { passive: false } as const;
    el.addEventListener('touchstart', onTouchStart, opts);
    el.addEventListener('touchmove', onTouchMove, opts);
    el.addEventListener('touchend', onTouchEnd);
    el.addEventListener('touchcancel', onTouchEnd);
    el.addEventListener('wheel', onWheel, opts);
    el.addEventListener('gesturestart', onGestureStart, opts);
    el.addEventListener('gesturechange', onGestureChange, opts);
    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('gesturestart', onGestureStart);
      el.removeEventListener('gesturechange', onGestureChange);
    };
  }, []);

  // Follow the playhead whenever it moves off screen: playback, the knob,
  // keys and edit jumps. Only playhead moves trigger this, so scrolling the
  // timeline by hand (or zooming) doesn't snap it back.
  const followRef = useRef({ zoom, headW, playing });
  followRef.current = { zoom, headW, playing };
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const { zoom: z, headW: hw, playing: isPlaying } = followRef.current;
    const x = playhead * z;
    const view = el.clientWidth - hw;
    const margin = Math.min(40, view * 0.1);
    if (x >= el.scrollLeft + margin && x <= el.scrollLeft + view - margin) return;
    // While playing, page so the playhead re-enters near the left edge; otherwise center it.
    const forward = x > el.scrollLeft;
    el.scrollLeft = Math.max(0, isPlaying ? (forward ? x - view * 0.15 : x - view * 0.85) : x - view / 2);
  }, [playhead]);

  const frameFromClientX = (clientX: number): number => {
    const el = scrollRef.current!;
    const rect = el.getBoundingClientRect();
    return Math.max(0, (clientX - rect.left - headW + el.scrollLeft) / zoom);
  };

  const trackSnaps = (trackId: string) => base.tracks.find((t) => t.id === trackId)?.snap !== false;
  /** Snap targets: edges of clips on tracks with snapping on, plus the playhead. */
  const snapPoints = (exclude: string[] = []) =>
    snapping ? [...editPoints(base, exclude, (c) => trackSnaps(c.trackId)), Math.round(playhead)] : [];

  const bladeFrame = (clientX: number): number =>
    snapFrame(Math.round(frameFromClientX(clientX)), snapPoints(), SNAP_PX / zoom);

  // -- dropping media and files ----------------------------------------------

  const [drop, setDrop] = useState<DropSpot | null>(null);
  // Read on drop, which can follow the last dragover before a re-render.
  const dropRef = useRef<DropSpot | null>(null);
  const dropKey = useRef('');

  const clearDrop = (cancelPreview: boolean) => {
    dropKey.current = '';
    dropRef.current = null;
    setDrop(null);
    setSnapLine(null);
    if (cancelPreview) props.onPreview(null);
  };

  // A bin drag that ends anywhere else (or is cancelled) leaves no preview behind.
  const dragMedia = props.dragMedia;
  useEffect(() => {
    if (!dragMedia && dropKey.current) clearDrop(true);
  }, [dragMedia]); // eslint-disable-line react-hooks/exhaustive-deps

  const onDragOver = (e: RDragEvent<HTMLDivElement>) => {
    const media = props.dragMedia;
    if (!media && !e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    const trackId = (e.target as HTMLElement).closest?.('[data-track-id]')?.getAttribute('data-track-id') ?? undefined;
    let start = Math.round(frameFromClientX(e.clientX));
    let snapped: number | null = null;
    if (props.snapping && (!trackId || trackSnaps(trackId))) {
      // Snap the start, or (for bin media, whose length is known) the end.
      const points = snapPoints();
      const threshold = SNAP_PX / zoom;
      const len = media?.durationFrames;
      const s0 = snapFrame(start, points, threshold);
      const e0 = len ? snapFrame(start + len, points, threshold) : start;
      const ds = s0 - start;
      const de = len ? e0 - (start + len) : 0;
      if (ds !== 0 && (de === 0 || Math.abs(ds) <= Math.abs(de))) snapped = start = s0;
      else if (de !== 0 && start + de >= 0) {
        start += de;
        snapped = e0;
      } else if (points.includes(start)) snapped = start;
    }
    const key = `${start}|${trackId}|${media?.id}`;
    if (key === dropKey.current) return;
    dropKey.current = key;
    dropRef.current = { frame: start, trackId };
    setDrop(dropRef.current);
    setSnapLine(snapped);
    if (media) {
      const kind = trackId ? base.tracks.find((t) => t.id === trackId)?.kind : undefined;
      props.onPreview(placeMedia(base, media, start, kind ? { [kind]: trackId } : {}).project);
    }
  };

  const onDragLeave = (e: RDragEvent<HTMLDivElement>) => {
    // dragleave also fires moving between children (Chrome often gives no
    // relatedTarget), so check the pointer really left the timeline.
    const r = e.currentTarget.getBoundingClientRect();
    const inside = e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom;
    if (!inside && dropKey.current) clearDrop(!!props.dragMedia);
  };

  const onDrop = (e: RDragEvent<HTMLDivElement>) => {
    const drop = dropRef.current;
    if (!drop) return;
    e.preventDefault();
    if (props.dragMedia) {
      // The preview already shows the result.
      props.onCommitPreview();
      clearDrop(false);
      return;
    }
    const files = [...e.dataTransfer.files];
    clearDrop(false);
    if (files.length) props.onDropFiles(files, drop.frame, drop.trackId);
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

  // -- clip pointer handling ---------------------------------------------------

  const onClipDown = (e: RPointerEvent<HTMLDivElement>, clip: Clip) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    const isSel = selected.has(clip.id);
    const additive = e.shiftKey || e.metaKey || e.ctrlKey;
    // The blade cuts on a tap, and touching an unselected clip selects it on a
    // tap. Either way the browser can still scroll if the finger moves.
    if (tool === 'blade' || (e.pointerType !== 'mouse' && !isSel) || additive) {
      tapRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY, clipId: clip.id, additive };
      return;
    }
    const handle = (e.target as HTMLElement).dataset.handle as DragMode | undefined;
    const rect = e.currentTarget.getBoundingClientRect();
    const edge = Math.min(8, rect.width / 4);
    let mode: DragMode = handle ?? 'move';
    if (!handle && e.pointerType === 'mouse') {
      if (e.clientX - rect.left < edge) mode = 'trimStart';
      else if (rect.right - e.clientX < edge) mode = 'trimEnd';
    }
    const ids = mode === 'move' && isSel ? selection : [clip.id];
    // Capture on the timeline, not the clip: a clip moved to another track is
    // drawn in that track's row, so its element is replaced mid-drag (and a
    // capture on it would be lost, leaving the drag stuck).
    scrollRef.current!.setPointerCapture(e.pointerId);
    dragRef.current = { mode, clip, ids, x0: e.clientX, y0: e.clientY, moved: false, pointerId: e.pointerId };
  };

  const onClipMove = (e: RPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const dx = e.clientX - d.x0;
    const dy = e.clientY - d.y0;
    if (!d.moved && Math.abs(dx) < DRAG_START_PX && Math.abs(dy) < DRAG_START_PX) return;
    if (!d.moved) {
      d.moved = true;
      if (!selected.has(d.clip.id)) props.onSelect([d.clip.id]);
      if (d.mode !== 'move') setTrimGhost(props.linked ? withLinked(base, [d.clip.id]) : [d.clip.id]);
    }
    const threshold = SNAP_PX / zoom;
    const c = d.clip;
    let snapped: number | null = null;
    // Clips on a track with snapping off move freely.
    const snapping = props.snapping && trackSnaps(c.trackId);

    if (d.mode === 'move') {
      const ids = props.linked ? withLinked(base, d.ids) : d.ids;
      const points = snapPoints(ids);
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
      // Dragging up/down changes tracks for clips of the dragged clip's kind only.
      // Target track: the row under the pointer (rows vary in height when
      // automation is open), counted among tracks of the dragged clip's kind.
      const kind = clipTrackKind(base, c);
      const sameKind = base.tracks.filter((t) => t.kind === kind);
      const rowEl = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest('[data-track-id]');
      const over = rowEl?.getAttribute('data-track-id');
      const from = sameKind.findIndex((t) => t.id === c.trackId);
      let to = sameKind.findIndex((t) => t.id === over);
      // Over a track of the other kind: the nearest track of the right kind
      // (video tracks are above audio ones).
      const overTrack = base.tracks.find((t) => t.id === over);
      if (to < 0 && overTrack) to = kind === 'video' ? sameKind.length - 1 : 0;
      if (to >= 0 && from >= 0) d.trackDelta = to - from;
      const trackDelta = d.trackDelta ?? 0;
      props.onPreview(moveClips(base, ids, delta, trackDelta, clipTrackKind(base, c)));
    } else {
      const points = snapPoints(props.linked ? withLinked(base, [c.id]) : [c.id]);
      const edgeFrame = d.mode === 'trimStart' ? c.start : clipEnd(c);
      let f = Math.round(edgeFrame + dx / zoom);
      if (snapping) {
        const sf = snapFrame(f, points, threshold);
        if (sf !== f || points.includes(f)) snapped = sf;
        f = sf;
      }
      const edge = d.mode === 'trimStart' ? 'start' : 'end';
      props.onPreview(props.linked ? trimLinked(base, c.id, edge, f) : trimClip(base, c.id, edge, f));
    }
    setSnapLine(snapped);
  };

  const onClipUp = (e: RPointerEvent<HTMLDivElement>, clip: Clip) => {
    clipUpAt.current = { t: performance.now(), x: e.clientX, y: e.clientY };
    const tap = tapRef.current;
    if (tap && tap.id === e.pointerId) {
      tapRef.current = null;
      if (tap.clipId !== clip.id || Math.hypot(e.clientX - tap.x, e.clientY - tap.y) >= TAP_PX) return;
      if (tool === 'blade') props.onBlade(clip.id, bladeFrame(e.clientX));
      else if (tap.additive) {
        props.onSelect(selected.has(clip.id) ? selection.filter((x) => x !== clip.id) : [...selection, clip.id]);
      } else props.onSelect([clip.id]);
    }
  };

  // Drags are captured by the timeline (see onClipDown), so they end here.
  const onDragUp = (e: RPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    clipUpAt.current = { t: performance.now(), x: e.clientX, y: e.clientY };
    dragRef.current = null;
    setSnapLine(null);
    setTrimGhost(null);
    if (d.moved) props.onCommitPreview();
    else props.onSelect([d.clip.id]);
  };

  const onTapCancel = () => {
    tapRef.current = null; // the browser took the touch for scrolling
  };

  const onDragCancel = (e: RPointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) cancelDrag();
  };

  function cancelDrag() {
    if (!dragRef.current) return;
    dragRef.current = null;
    setSnapLine(null);
    setTrimGhost(null);
    props.onPreview(null);
  }

  // -- track reorder and menu --------------------------------------------------

  const [trackDrag, setTrackDrag] = useState<TrackDrag | null>(null);
  const [menu, setMenu] = useState<{ id: string; x: number; y: number } | null>(null);

  const onHeadDown = (e: RPointerEvent<HTMLElement>, t: Track) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setTrackDrag({ id: t.id, pointerId: e.pointerId, y0: e.clientY, moved: false });
  };
  const onHeadMove = (e: RPointerEvent<HTMLElement>) => {
    const d = trackDrag;
    if (!d || d.pointerId !== e.pointerId) return;
    if (!d.moved && Math.abs(e.clientY - d.y0) < DRAG_START_PX) return;
    const t = base.tracks.find((x) => x.id === d.id)!;
    const same = base.tracks.filter((x) => x.kind === t.kind);
    const from = same.indexOf(t);
    // The row under the pointer, if it holds the same kind of track.
    const row = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest('[data-track-id]');
    const over = same.findIndex((x) => x.id === row?.getAttribute('data-track-id'));
    let next: TrackDrag = { ...d, moved: true };
    if (over >= 0 && row) {
      const r = row.getBoundingClientRect();
      const below = e.clientY > r.top + r.height / 2;
      let to = over + (below ? 1 : 0);
      if (to > from) to -= 1;
      next = { ...next, to, line: to === from ? undefined : { trackId: same[over].id, below } };
    } else if (e.clientY < (scrollRef.current?.getBoundingClientRect().top ?? 0) + RULER_H) {
      next = { ...next, to: 0, line: from === 0 ? undefined : { trackId: same[0].id, below: false } };
    }
    setTrackDrag(next);
  };
  const onHeadUp = (e: RPointerEvent<HTMLElement>, t: Track) => {
    const d = trackDrag;
    if (!d || d.pointerId !== e.pointerId) return;
    setTrackDrag(null);
    if (!d.moved) {
      // A tap on the track name opens its menu.
      const r = e.currentTarget.getBoundingClientRect();
      setMenu({ id: t.id, x: r.left, y: r.bottom + 2 });
    } else if (d.to !== undefined) props.onMoveTrack(d.id, d.to);
  };

  const onLaneClick = (e: React.MouseEvent) => {
    // The click that follows a clip tap can land on the lane; ignore that one only.
    const u = clipUpAt.current;
    if (performance.now() - u.t < 500 && Math.hypot(e.clientX - u.x, e.clientY - u.y) < TAP_PX) return;
    props.onSelect([]);
    props.onSeek(Math.round(frameFromClientX(e.clientX)));
  };

  const onInnerMove = (e: RPointerEvent<HTMLDivElement>) => {
    if (tool !== 'blade' || e.pointerType !== 'mouse') return;
    setBladeHover(bladeFrame(e.clientX));
  };

  // -- ruler ticks -------------------------------------------------------------

  const ticks = useMemo(() => {
    const fps = project.fps;
    const steps = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1800, 3600].map((s) => s * fps);
    const major = steps.find((s) => s * zoom >= 110) ?? steps[steps.length - 1];
    const divisions = [15, 12, 10, 6, 5, 4, 3, 2, 1];
    const n = divisions.find((d) => Number.isInteger(major / d) && (major / d) * zoom >= 8) ?? 1;
    const minor = major / n;
    const out: { f: number; major: boolean }[] = [];
    for (let f = 0; f <= contentFrames; f += minor) out.push({ f, major: f % major === 0 });
    return out;
  }, [zoom, contentFrames, project.fps]);

  return (
    <div
      className={`timeline tool-${tool}${drop ? ' dropping' : ''}`}
      ref={scrollRef}
      data-testid="timeline"
      onPointerMove={onClipMove}
      onPointerUp={onDragUp}
      onPointerCancel={onDragCancel}
      onLostPointerCapture={onDragCancel}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <div
        className="tl-inner"
        style={{ width: width + headW }}
        onPointerMove={onInnerMove}
        onPointerLeave={() => setBladeHover(null)}
      >
        <div className="tl-ruler-row" style={{ height: RULER_H }}>
          <div className="tl-corner">{timecode(playhead, project.fps)}</div>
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
                {t.major && <span>{timecode(t.f, project.fps)}</span>}
              </div>
            ))}
          </div>
        </div>

        {project.tracks.map((t) => (
          <Fragment key={t.id}>
          <div
            className={`tl-row kind-${t.kind}${drop?.trackId === t.id ? ' drop-target' : ''}${
              trackDrag?.line?.trackId === t.id ? (trackDrag.line.below ? ' track-drop-below' : ' track-drop-above') : ''
            }${trackDrag?.moved && trackDrag.id === t.id ? ' track-dragging' : ''}`}
            style={{ height: TRACK_H }}
            data-track={t.name}
            data-track-id={t.id}
          >
            <TrackHeader
              track={t}
              onChange={(patch) => props.onTrackChange(t.id, patch)}
              onRemove={() => props.onRemoveTrack(t.id)}
              onExpand={() => props.onTrackView(t.id, { expanded: !t.expanded })}
              onNameDown={(e) => onHeadDown(e, t)}
              onNameMove={onHeadMove}
              onNameUp={(e) => onHeadUp(e, t)}
              onNameCancel={() => setTrackDrag(null)}
              onMenu={(x, y) => setMenu({ id: t.id, x, y })}
            />
            <div className={t.hidden ? 'tl-lane hidden' : 'tl-lane'} style={{ width }} onClick={onLaneClick}>
              {trimGhost &&
                project.clips
                  .filter((c) => c.trackId === t.id && trimGhost.includes(c.id))
                  .map((c) => <TrimGhost key={`ghost-${c.id}`} clip={c} project={project} zoom={zoom} />)}
              {project.clips
                .filter((c) => c.trackId === t.id)
                .map((c) => (
                  <ClipView
                    key={c.id}
                    clip={c}
                    project={project}
                    zoom={zoom}
                    selected={selected.has(c.id)}
                    hotFrame={playing ? null : Math.round(playhead)}
                    onGainEdit={(next, commit) => {
                      const p = { ...base, clips: base.clips.map((x) => (x.id === next.id ? next : x)) };
                      props.onPreview(p);
                      if (commit) props.onCommitPreview();
                    }}
                    onPointerDown={(e) => onClipDown(e, c)}
                    onPointerUp={(e) => onClipUp(e, c)}
                    onPointerCancel={onTapCancel}
                  />
                ))}
              {project.clips
                .filter((c) => c.trackId === t.id && (c.transitionIn || c.transitionOut))
                .flatMap((c) =>
                  (['in', 'out'] as const).map((edge) => (
                    <TransitionView
                      key={`tr-${c.id}-${edge}`}
                      tref={{ clipId: c.id, edge }}
                      project={project}
                      zoom={zoom}
                      selected={props.selectedTransition?.clipId === c.id && props.selectedTransition.edge === edge}
                      passive={
                        selected.has(c.id) ||
                        (edge === 'in' && !!previousAdjacent(project, c) && selected.has(previousAdjacent(project, c)!.id))
                      }
                      onSelect={(ref) => props.onSelectTransition(ref)}
                      onResize={(ref, d, commit) => {
                        const ids = props.linked ? withLinked(base, [ref.clipId]) : [ref.clipId];
                        let p = base;
                        for (const id of ids) {
                          const cur = getTransition(p, { clipId: id, edge: ref.edge });
                          if (cur) p = setEdgeTransition(p, id, ref.edge, { ...cur, duration: d });
                        }
                        props.onPreview(p);
                        if (commit) props.onCommitPreview();
                      }}
                      frameAt={(x) => frameFromClientX(x)}
                    />
                  )),
                )}
            </div>
          </div>
          {t.expanded && (
            <AutomationRow
              track={t}
              project={project}
              base={base}
              zoom={zoom}
              width={width}
              playhead={Math.round(playhead)}
              active={activeLane[t.id]}
              onActive={(id) => setActiveLane((m) => ({ ...m, [t.id]: id }))}
              onLanes={(lanes) => props.onTrackView(t.id, { lanes })}
              onEditClip={(next, commit) => {
                props.onPreview({ ...base, clips: base.clips.map((x) => (x.id === next.id ? next : x)) });
                if (commit) props.onCommitPreview();
              }}
              onSeek={props.onSeek}
            />
          )}
          </Fragment>
        ))}

        {snapLine !== null && <div className="tl-snap" style={{ left: headW + snapLine * zoom }} />}
        {drop && !props.dragMedia && (
          <div className="tl-drop" style={{ left: headW + drop.frame * zoom }} data-testid="drop-marker" />
        )}
        {tool === 'blade' && bladeHover !== null && (
          <div className="tl-blade" style={{ left: headW + bladeHover * zoom }} />
        )}
        <div className="tl-playhead" style={{ transform: `translateX(${headW + playhead * zoom}px)` }} />
      </div>
      {menu && (() => {
        const t = base.tracks.find((x) => x.id === menu.id);
        if (!t) return null;
        const same = base.tracks.filter((x) => x.kind === t.kind);
        const idx = same.indexOf(t);
        const act = (fn: () => void) => () => {
          setMenu(null);
          fn();
        };
        return (
          <div className="menu-backdrop" onPointerDown={() => setMenu(null)} onContextMenu={(e) => (e.preventDefault(), setMenu(null))}>
            <div
              className="track-menu"
              role="menu"
              style={{ left: Math.min(menu.x, window.innerWidth - 190), top: Math.min(menu.y, window.innerHeight - 190) }}
              onPointerDown={(e) => e.stopPropagation()}
              data-testid="track-menu"
            >
              <div className="track-menu-title">{t.kind === 'video' ? 'Video' : 'Audio'} track {t.name}</div>
              <button role="menuitem" onClick={act(() => props.onInsertTrack(t.id, 'above'))}>Add track above</button>
              <button role="menuitem" onClick={act(() => props.onInsertTrack(t.id, 'below'))}>Add track below</button>
              <button role="menuitem" disabled={idx === 0} onClick={act(() => props.onMoveTrack(t.id, idx - 1))}>Move up</button>
              <button role="menuitem" disabled={idx === same.length - 1} onClick={act(() => props.onMoveTrack(t.id, idx + 1))}>
                Move down
              </button>
              <button role="menuitem" className="danger" onClick={act(() => props.onRemoveTrack(t.id))}>Remove track</button>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

function TrackHeader({
  track,
  onChange,
  onRemove,
  onExpand,
  onNameDown,
  onNameMove,
  onNameUp,
  onNameCancel,
  onMenu,
}: {
  onExpand(): void;
  track: Track;
  onChange(patch: Partial<Pick<Track, 'muted' | 'solo' | 'hidden' | 'snap'>>): void;
  onRemove(): void;
  onNameDown(e: RPointerEvent<HTMLElement>): void;
  onNameMove(e: RPointerEvent<HTMLElement>): void;
  onNameUp(e: RPointerEvent<HTMLElement>): void;
  onNameCancel(): void;
  onMenu(x: number, y: number): void;
}) {
  const n = track.name.replace(/^\D+/, '');
  return (
    <div
      className="tl-head"
      onContextMenu={(e) => {
        e.preventDefault();
        onMenu(e.clientX, e.clientY);
      }}
    >
      <div
        className="tl-head-top"
        title="Drag to reorder tracks; tap for track options"
        onPointerDown={onNameDown}
        onPointerMove={onNameMove}
        onPointerUp={onNameUp}
        onPointerCancel={onNameCancel}
        data-testid="track-name"
      >
        <span className="tl-badge">{track.name}</span>
        <span className="tl-label">{track.kind === 'video' ? `Video ${n}` : `Audio ${n}`}</span>
        <span className="tl-menu-caret" aria-hidden="true">▾</span>
      </div>
      <div className="tl-flags">
        {track.kind === 'video' ? (
          <button
            className={track.hidden ? 'flag on' : 'flag'}
            title={track.hidden ? 'Show track' : 'Hide track'}
            aria-pressed={track.hidden}
            onClick={() => onChange({ hidden: !track.hidden })}
          >
            <Icon name={track.hidden ? 'eyeOff' : 'eye'} size={13} />
          </button>
        ) : (
          <>
            <button
              className={track.muted ? 'flag on mute' : 'flag'}
              title={track.muted ? 'Unmute track' : 'Mute track'}
              aria-pressed={track.muted}
              onClick={() => onChange({ muted: !track.muted })}
            >
              M
            </button>
            <button
              className={track.solo ? 'flag on solo' : 'flag'}
              title={track.solo ? 'Unsolo track' : 'Solo track'}
              aria-pressed={track.solo}
              onClick={() => onChange({ solo: !track.solo })}
            >
              S
            </button>
          </>
        )}
        <button
          className={track.snap === false ? 'flag snap-off' : 'flag'}
          title={track.snap === false ? 'Magnet off: this track\'s clip edges aren\'t snap points or SmartKnob detents (click to turn on)' : 'Magnet on: this track\'s clip edges are snap points and SmartKnob detents (click to turn off)'}
          aria-pressed={track.snap !== false}
          aria-label="Track snapping"
          data-testid="track-snap"
          onClick={() => onChange({ snap: track.snap === false })}
        >
          <Icon name="magnet" size={12} />
        </button>
        <button
          className={track.expanded ? 'flag on' : 'flag'}
          title={track.expanded ? 'Hide keyframe curves' : 'Show keyframe curves for this track'}
          aria-pressed={!!track.expanded}
          onClick={onExpand}
          data-testid="track-curves"
        >
          <Icon name="curve" size={12} />
        </button>
        <button className="flag del" title="Remove track" onClick={onRemove}>
          <Icon name="close" size={12} />
        </button>
      </div>
    </div>
  );
}

interface ClipViewProps {
  clip: Clip;
  project: Project;
  zoom: number;
  selected: boolean;
  /** Playhead frame when parked; clip edges exactly there are highlighted. */
  hotFrame: number | null;
  /** A volume/keyframe edit from the gain line; `commit` on release. */
  onGainEdit(next: Clip, commit: boolean): void;
  onPointerDown(e: RPointerEvent<HTMLDivElement>): void;
  onPointerUp(e: RPointerEvent<HTMLDivElement>): void;
  onPointerCancel(): void;
}

function ClipView({ clip, project, zoom, selected, hotFrame, onGainEdit, ...h }: ClipViewProps) {
  const kind = clip.kind === 'text' || clip.kind === 'focus' ? clip.kind : clipTrackKind(project, clip);
  const media = clip.kind === 'media' ? project.media[clip.mediaId] : undefined;
  const label =
    clip.kind === 'text'
      ? clip.text
      : clip.kind === 'focus'
        ? focusLabel(clip)
        : (media?.name ?? 'Missing media');
  const w = Math.max(2, clip.duration * zoom);
  const vis = media ? visuals.get(media.id) : undefined;
  return (
    <div
      className={`clip clip-${kind}${selected ? ' selected' : ''}${hotFrame === clip.start ? ' hot-in' : ''}${
        hotFrame === clipEnd(clip) ? ' hot-out' : ''
      }${w < NARROW_CLIP_PX ? ' narrow' : ''}`}
      style={{ transform: `translateX(${clip.start * zoom}px)`, width: w }}
      data-testid="clip"
      data-clip-id={clip.id}
      aria-label={label}
      onClick={(e) => e.stopPropagation()}
      {...h}
    >
      <span className="clip-body">
        {kind === 'video' && clip.kind === 'media' && <Filmstrip clip={clip} fps={project.fps} zoom={zoom} width={w} vis={vis} />}
        {kind === 'audio' && clip.kind === 'media' && vis?.peaks && (
          <Waveform
            peaks={vis.peaks}
            perSec={vis.peaksPerSec}
            fromSec={clip.sourceIn / project.fps}
            seconds={clip.duration / project.fps}
            width={w}
            clip={clip}
          />
        )}
      </span>
      {kind === 'audio' && clip.kind === 'media' && (
        <GainLine clip={clip} zoom={zoom} width={w} selected={selected} onEdit={onGainEdit} />
      )}
      <span className="clip-name">
        {clip.linkId && <Icon name="link" size={10} />}
        {kind === 'text' && <Icon name="text" size={11} />}
        {kind === 'focus' && <Icon name="focus" size={11} />}
        <span className="clip-label">{label}</span>
      </span>
      {selected && (
        <>
          <span className="clip-handle start" data-handle="trimStart" />
          <span className="clip-handle end" data-handle="trimEnd" />
        </>
      )}
    </div>
  );
}

const TILE_W = 64;
const MAX_TILES = 60;

function Filmstrip(props: { clip: MediaClip; fps: number; zoom: number; width: number; vis: MediaVisuals | undefined }) {
  const { clip, fps, zoom, width, vis } = props;
  const n = Math.min(MAX_TILES, Math.ceil(width / TILE_W));
  const tiles = [];
  for (let i = 0; i < n; i++) {
    const x = i * TILE_W;
    const url = thumbAt(vis, (clip.sourceIn + x / zoom) / fps);
    tiles.push(
      url ? (
        <img key={i} className="tile" src={url} alt="" draggable={false} style={{ left: x }} />
      ) : (
        <span key={i} className="tile empty" style={{ left: x }} />
      ),
    );
  }
  return <>{tiles}</>;
}

function Waveform(props: {
  peaks: Float32Array;
  perSec: number;
  fromSec: number;
  seconds: number;
  width: number;
  /** Drawn at its playback level (volume and keyframes). */
  clip: MediaClip;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { peaks, perSec, fromSec, seconds, width, clip } = props;
  const base = clip.attrs?.gain ?? 0;
  const env = clip.envelopes?.gain;
  const cssW = Math.min(width, 4000);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cssH = c.clientHeight || 30;
    c.width = Math.max(1, Math.round(cssW * dpr));
    c.height = Math.round(cssH * dpr);
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = getComputedStyle(c).color;
    const mid = c.height / 2;
    const cols = c.width;
    for (let x = 0; x < cols; x++) {
      const a = Math.floor((fromSec + (x / cols) * seconds) * perSec);
      const b = Math.max(a + 1, Math.floor((fromSec + ((x + 1) / cols) * seconds) * perSec));
      let m = 0;
      for (let i = a; i < b && i < peaks.length; i++) if (peaks[i] > m) m = peaks[i];
      const srcFrame = clip.sourceIn + (x / cols) * clip.duration;
      m = Math.min(1, m * dbToGain(base + evalEnvelope(env, srcFrame, 0)));
      // A gentle curve keeps quiet passages visible.
      const hh = Math.sqrt(m) * mid * 0.95;
      ctx.fillRect(x, mid - hh, 1, Math.max(1, hh * 2));
    }
  }, [peaks, perSec, fromSec, seconds, cssW, clip.sourceIn, clip.duration, base, env]);
  return <canvas ref={ref} className="wave" style={{ width: cssW }} />;
}

// -- volume line --------------------------------------------------------------

const DB_TOP = 12;
const DB_BOTTOM = -60;
/** Vertical position (0 = top, 1 = bottom) for a level in dB. */
const dbToY = (db: number) => Math.max(0, Math.min(1, (DB_TOP - db) / (DB_TOP - DB_BOTTOM)));
const yToDb = (y: number) => DB_TOP - y * (DB_TOP - DB_BOTTOM);

/**
 * The clip's volume as a line over its waveform. Drag the line to change the
 * clip volume; when the clip is selected, drag keyframe points, double-click
 * the line to add one, double-click a point to remove it.
 */
function GainLine(props: {
  clip: MediaClip;
  zoom: number;
  width: number;
  selected: boolean;
  onEdit(next: Clip, commit: boolean): void;
}) {
  const { clip, zoom, width, selected } = props;
  const svg = useRef<SVGSVGElement>(null);
  // `start` is the clip as it was when the drag began; `clip` is the live preview.
  const drag = useRef<{ id: number; kind: 'line' | number; y0: number; db0: number; start: MediaClip; last: Clip } | null>(null);
  const base = clip.attrs?.gain ?? 0;
  const pts = clip.envelopes?.gain ?? [];
  const w = Math.min(width, 4000);
  const xFor = (t: number) => ((t - clip.sourceIn) / clip.duration) * w;

  // Line: keyframes inside the clip plus the values at both edges.
  const inside = pts.filter((p) => p.t > clip.sourceIn && p.t < clip.sourceIn + clip.duration);
  const line = [
    { x: 0, db: base + evalEnvelope(pts, clip.sourceIn, 0) },
    ...inside.map((p) => ({ x: xFor(p.t), db: base + p.v })),
    { x: w, db: base + evalEnvelope(pts, clip.sourceIn + clip.duration, 0) },
  ];

  const height = () => svg.current?.getBoundingClientRect().height || 30;
  const localX = (clientX: number) => clientX - (svg.current?.getBoundingClientRect().left ?? 0);
  const roundDb = (db: number) => {
    const r = Math.round(db * 10) / 10;
    return Math.abs(r) < 0.6 ? 0 : r; // a little stickiness at 0 dB
  };

  const onDown = (e: RPointerEvent<Element>, kind: 'line' | number) => {
    if (!selected) return; // first tap selects the clip
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    const db0 = kind === 'line' ? base : pts[kind].v;
    drag.current = { id: e.pointerId, kind, y0: e.clientY, db0, start: clip, last: clip };
  };
  const onMove = (e: RPointerEvent<Element>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    e.stopPropagation();
    const ddb = -((e.clientY - d.y0) / height()) * (DB_TOP - DB_BOTTOM);
    let next: Clip;
    const s = d.start;
    if (d.kind === 'line') {
      next = withParam(s, 'gain', roundDb(d.db0 + ddb));
    } else {
      const t = s.sourceIn + (localX(e.clientX) / w) * s.duration;
      const v = Math.max(DB_BOTTOM, Math.min(DB_TOP, roundDb(d.db0 + ddb)));
      next = withGainEnvelope(s, movePoint(s.envelopes?.gain ?? [], d.kind, t, v));
    }
    d.last = next;
    props.onEdit(next, false);
  };
  const onUp = (e: RPointerEvent<Element>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    e.stopPropagation();
    drag.current = null;
    // Compare with the drag's start: `clip` is already the preview by now.
    if (d.last !== d.start) props.onEdit(d.last, true);
  };
  const addAt = (e: React.MouseEvent) => {
    if (!selected) return;
    e.stopPropagation();
    const t = clip.sourceIn + (localX(e.clientX) / w) * clip.duration;
    props.onEdit(withGainEnvelope(clip, addPoint(pts, t, evalEnvelope(pts, t, 0))), true);
  };
  const removeAt = (e: React.MouseEvent, i: number) => {
    e.stopPropagation();
    props.onEdit(withGainEnvelope(clip, removePoint(pts, i)), true);
  };

  const pathD = line.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${(dbToY(p.db) * 100).toFixed(2)}`).join(' ');
  return (
    <div className={`gain-wrap${selected ? ' editable' : ''}`} style={{ width: w }} data-testid="gain-line">
      <svg ref={svg} className="gain-line" viewBox={`0 0 ${w} 100`} preserveAspectRatio="none">
        <path d={pathD} className="gain-path" vectorEffect="non-scaling-stroke" />
        {selected && (
          <path
            d={pathD}
            className="gain-hit"
            vectorEffect="non-scaling-stroke"
            onPointerDown={(e) => onDown(e, 'line')}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onDoubleClick={addAt}
            data-testid="gain-hit"
          >
            <title>{`Volume ${base > 0 ? '+' : ''}${base.toFixed(1)} dB · drag to change · double-click to add a keyframe`}</title>
          </path>
        )}
      </svg>
      {pts.map((p, i) =>
        p.t < clip.sourceIn || p.t > clip.sourceIn + clip.duration ? null : (
          <span
            key={i}
            className="gain-pt"
            style={{ left: xFor(p.t), top: `${dbToY(base + p.v) * 100}%` }}
            title={`${(base + p.v).toFixed(1)} dB · drag to move · double-click to remove`}
            onPointerDown={(e) => onDown(e, i)}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onDoubleClick={(e) => removeAt(e, i)}
            data-testid="gain-point"
          />
        ),
      )}
    </div>
  );
}

/** The clip's whole source media, drawn behind it while trimming. */
function TrimGhost({ clip, project, zoom }: { clip: Clip; project: Project; zoom: number }) {
  if (clip.kind !== 'media') return null;
  const m = project.media[clip.mediaId];
  if (!m) return null;
  const start = clip.start - clip.sourceIn;
  return (
    <span
      className="tl-ghost"
      data-testid="trim-ghost"
      style={{ transform: `translateX(${start * zoom}px)`, width: m.durationFrames * zoom }}
    >
      <span className="tl-ghost-label">{m.name} · full length</span>
    </span>
  );
}

interface TransitionViewProps {
  tref: TransitionRef;
  project: Project;
  zoom: number;
  selected: boolean;
  /** A neighboring clip is selected: let pointer events reach its trim handles. */
  passive: boolean;
  onSelect(ref: TransitionRef): void;
  /** New duration in frames while dragging an edge; `commit` on release. */
  onResize(ref: TransitionRef, duration: number, commit: boolean): void;
  frameAt(clientX: number): number;
}

/**
 * A transition box drawn to scale. Select it to edit it in the inspector, and
 * drag its edges to change its length. A cut transition stays centered on the
 * cut, so dragging either edge grows or shrinks both sides.
 */
function TransitionView({ tref, project, zoom, selected, passive, onSelect, onResize, frameAt }: TransitionViewProps) {
  const clip = project.clips.find((c) => c.id === tref.clipId)!;
  const t = tref.edge === 'in' ? clip.transitionIn : clip.transitionOut;
  const win = tref.edge === 'in' ? transitionWindow(project, clip) : outTransitionWindow(project, clip);
  const drag = useRef<{ id: number; side: 'l' | 'r'; last: number } | null>(null);
  if (!win || !t) return null;
  const cut = tref.edge === 'in' && previousAdjacent(project, clip) !== undefined;
  const label = transitionLabel(t.type, cut ? 'cut' : tref.edge);
  const w = Math.max(8, (win.end - win.start) * zoom);
  // Which edges can be dragged.
  const left = cut || tref.edge === 'out';
  const right = cut || tref.edge === 'in';

  const durationFor = (clientX: number): number => {
    const f = Math.round(frameAt(clientX));
    if (cut) return 2 * Math.abs(f - clip.start);
    if (tref.edge === 'in') return f - clip.start;
    return clipEnd(clip) - f;
  };

  const onDown = (e: RPointerEvent<HTMLSpanElement>) => {
    e.stopPropagation();
    const side = (e.target as HTMLElement).dataset.side as 'l' | 'r' | undefined;
    if (!side || !selected) {
      onSelect(tref);
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, side, last: t.duration };
  };
  const onMove = (e: RPointerEvent<HTMLSpanElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    d.last = Math.max(2, durationFor(e.clientX));
    onResize(tref, d.last, false);
  };
  const onUp = (e: RPointerEvent<HTMLSpanElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    onResize(tref, d.last, true);
  };

  return (
    <span
      className={`tl-trans t-${t.type}${selected ? ' selected' : ''}${passive && !selected ? ' passive' : ''}`}
      style={{ transform: `translateX(${win.start * zoom}px)`, width: w }}
      title={`${label} · ${t.duration} frames`}
      data-testid="transition"
      data-edge={tref.edge}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={() => (drag.current = null)}
      onClick={(e) => e.stopPropagation()}
    >
      {w >= 76 && <span className="tl-trans-label">{label}</span>}
      {selected && left && <span className="tl-trans-handle l" data-side="l" />}
      {selected && right && <span className="tl-trans-handle r" data-side="r" />}
    </span>
  );
}

export function transitionName(t: string): string {
  return t === 'dissolve' ? 'Cross Dissolve' : t === 'dipBlack' ? 'Dip to Black' : 'Dip to White';
}

/** Name for a transition at a cut, or a fade at a clip's free start or end. */
export function transitionLabel(t: string, where: 'cut' | 'in' | 'out'): string {
  if (t !== 'dissolve' || where === 'cut') return transitionName(t);
  return where === 'in' ? 'Fade In' : 'Fade Out';
}

/** "Zoom 2.5×", "Spotlight" or "Zoom 2.5× + spotlight". */
export function focusLabel(c: FocusClip): string {
  const z = `Zoom ${zoomFor(c.region).toFixed(1)}×`;
  return c.mode === 'zoom' ? z : c.mode === 'spotlight' ? 'Spotlight' : `${z} + spotlight`;
}
