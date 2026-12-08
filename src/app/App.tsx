import { useCallback, useEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore } from 'react';
import {
  addClip,
  addTrack,
  insertTrack,
  moveTrack,
  changeFrameRate,
  copyClips,
  deleteClips,
  editPoints,
  emptyProject,
  newId,
  pasteClips,
  clipsUsingMedia,
  clipTrackKind,
  placeMedia,
  removeMedia,
  removeTrack,
  setResolution,
  setEdgeTransition,
  getTransition,
  transitionOwner,
  type Edge,
  type TransitionRef,
  splitAt,
  totalFrames,
  updateTrack,
  withLinked,
  type ClipboardData,
} from '../core/timeline.ts';
import {
  clipEnd,
  type Clip,
  type FocusClip,
  type MediaInfo,
  type Project,
  type TextClip,
  type Transition,
  type TransitionType,
} from '../core/types.ts';
import { trackFrameAt, videoTracksBottomUp } from '../core/compose.ts';
import { visuals } from '../media/visuals.ts';
import { shortDuration, timecode } from './format.ts';
import { demoProject } from '../demo.ts';
import { Player } from '../engine/player.ts';
import { FileMedia, probeFile, SyntheticMedia } from '../media/sources.ts';
import {
  createProject,
  deleteProject,
  duplicateProject,
  getLastOpen,
  listProjects,
  openProject,
  renameProject,
  requestPersistence,
  saveMediaBlob,
  collectUnusedMedia,
  saveProject,
  setLastOpen,
  type Restored,
} from '../persist/autosave.ts';
import { ProjectsDialog } from './ProjectsDialog.tsx';
import { EnvironmentBanner } from './EnvironmentBanner.tsx';
import { KnobPanel } from './KnobPanel.tsx';
import { InspectorPanel } from './InspectorPanel.tsx';
import { editorReducer, initEditor } from './editorState.ts';
import { ExportDialog } from './ExportDialog.tsx';
import { SettingsDialog } from './SettingsDialog.tsx';
import { useSmartKnob } from './useSmartKnob.ts';
import type { KnobContext } from '../smartknob/controller.ts';
import { Icon } from './icons.tsx';
import { MediaBin } from './MediaBin.tsx';
import { Timeline, transitionLabel, transitionName, type Tool } from './Timeline.tsx';
import { Viewer } from './Viewer.tsx';

const ZOOM_MIN = 0.05;
const DEMO_NAME = 'Big Buck Bunny demo';
const ZOOM_MAX = 40;

export function App() {
  const [editor, dispatch] = useReducer(editorReducer, undefined, () => initEditor(demoProject()));
  const committed = editor.history.present;
  const project = editor.preview ?? committed;

  const playerRef = useRef<Player | null>(null);
  playerRef.current ??= new Player(project);
  const player = playerRef.current;
  const pstate = useSyncExternalStore(player.subscribe, player.getState);

  const blobs = useRef(new Map<string, Blob>());
  const [importing, setImporting] = useState(0);
  const [zoom, setZoom] = useState(4);
  const [snapping, setSnapping] = useState(true);
  const [linked, setLinked] = useState(true);
  const [tool, setTool] = useState<Tool>('select');
  const [binOpen, setBinOpen] = useState(false);
  const clipboard = useRef<ClipboardData | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const timelineWrap = useRef<HTMLDivElement>(null);
  const [exporting, setExporting] = useState(false);
  // The preview stays still while exporting (see Player.setHeld).
  useEffect(() => {
    player.setHeld(exporting);
  }, [exporting, player]);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [saveState, setSaveState] = useState<'restoring' | 'saved' | 'saving' | 'off'>('restoring');
  const [projectId, setProjectId] = useState<string | null>(null);
  const [projectName, setProjectName] = useState(DEMO_NAME);
  const [projectsOpen, setProjectsOpen] = useState(false);
  // Docked on desktop; a sheet you open on phones.
  const [inspectorOpen, setInspectorOpen] = useState(() => window.innerWidth > 720);
  const current = useRef({ id: projectId, name: projectName, project: committed });
  current.current = { id: projectId, name: projectName, project: committed };

  // Keep a decoder handle for every media item.
  const [loadingMedia, setLoadingMedia] = useState(0);
  const fetching = useRef(new Set<string>());
  useEffect(() => {
    let added = false;
    for (const m of Object.values(project.media)) {
      if (player.media.has(m.id)) continue;
      if (m.source.type === 'synthetic') {
        const handle = new SyntheticMedia(m, m.source.preset, project.fps);
        player.media.set(m.id, handle);
        visuals.request(handle);
      } else if (m.source.type === 'url') {
        // Bundled media (the demo clips) is fetched rather than stored.
        if (fetching.current.has(m.id)) continue;
        fetching.current.add(m.id);
        setLoadingMedia((n) => n + 1);
        fetch(m.source.url)
          .then((r) => {
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            return r.blob();
          })
          .then((blob) => {
            blobs.current.set(m.id, blob);
            const handle = new FileMedia(m, blob);
            player.media.set(m.id, handle);
            player.mediaReady(m.id);
            visuals.request(handle);
          })
          .catch((e) => {
            fetching.current.delete(m.id);
            flash(`Couldn't load ${m.name}: ${(e as Error).message}`);
          })
          .finally(() => setLoadingMedia((n) => n - 1));
        continue;
      } else {
        const blob = blobs.current.get(m.id);
        if (!blob) continue;
        const handle = new FileMedia(m, blob);
        player.media.set(m.id, handle);
        visuals.request(handle);
      }
      added = true;
    }
    player.setProject(project);
    if (added) player.requestRender(true);
  }, [project, player]); // eslint-disable-line react-hooks/exhaustive-deps

  const flash = useCallback((msg: string, ms = 3500) => {
    setStatus(msg);
    window.setTimeout(() => setStatus((s) => (s === msg ? null : s)), ms);
  }, []);

  // Fit the whole timeline on first load and when a new project loads.
  const fitZoom = useCallback((p: Project) => {
    const w = timelineWrap.current?.clientWidth ?? 800;
    const head = w <= 720 ? 90 : 120;
    setZoom(Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, (w - head - 24) / (totalFrames(p) * 1.05))));
  }, []);
  useEffect(() => fitZoom(committed), []); // eslint-disable-line react-hooks/exhaustive-deps

  // Open the last project (or the most recent one); first visit starts with the demo.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const last = await getLastOpen();
      let r = last ? await openProject(last) : null;
      if (!r) {
        const recent = (await listProjects())[0];
        if (recent) r = await openProject(recent.id);
      }
      if (cancelled) return;
      if (r) {
        for (const [id, blob] of r.blobs) blobs.current.set(id, blob);
        dispatch({ type: 'load', project: r.project });
        fitZoom(r.project);
      } else {
        const id = await createProject(DEMO_NAME, current.current.project);
        r = { id, name: DEMO_NAME, project: current.current.project, blobs: new Map() };
      }
      if (cancelled) return;
      setProjectId(r.id);
      setProjectName(r.name);
      await setLastOpen(r.id);
      // Free files removed from the bin in earlier sessions. Removal keeps
      // them until now so it can be undone; undo history starts empty here.
      void collectUnusedMedia(blobs.current.keys()).catch((e) => console.warn('Media cleanup failed', e));
    })().then(
      () => !cancelled && setSaveState('saved'),
      (e) => {
        console.warn('Autosave unavailable', e);
        if (!cancelled) setSaveState('off');
      },
    );
    return () => {
      cancelled = true;
    };
  }, [fitZoom]);

  // Save the committed project shortly after each change.
  useEffect(() => {
    if (saveState === 'restoring' || saveState === 'off' || !projectId) return;
    setSaveState('saving');
    const t = window.setTimeout(() => {
      saveProject(projectId, projectName, committed).then(
        () => setSaveState('saved'),
        (e) => {
          console.warn('Autosave failed', e);
          setSaveState('off');
        },
      );
    }, 400);
    return () => window.clearTimeout(t);
  }, [committed, projectId, projectName]); // eslint-disable-line react-hooks/exhaustive-deps

  // -- projects -------------------------------------------------------------

  /** Save the open project now (before switching away from it). */
  const flushSave = async () => {
    const c = current.current;
    if (c.id && saveState !== 'off') await saveProject(c.id, c.name, c.project).catch(() => undefined);
  };

  const switchTo = async (r: Restored) => {
    player.pause();
    for (const [id, blob] of r.blobs) blobs.current.set(id, blob);
    dispatch({ type: 'load', project: r.project });
    setTransSel(null);
    setProjectId(r.id);
    setProjectName(r.name);
    await setLastOpen(r.id).catch(() => undefined);
    player.seek(0);
    fitZoom(r.project);
    setBinOpen(false);
  };

  const projectActions = {
    async create(kind: 'empty' | 'demo') {
      await flushSave();
      const project = kind === 'demo' ? demoProject() : emptyProject(30, 1920, 1080);
      const name = kind === 'demo' ? DEMO_NAME : 'Untitled project';
      if (saveState === 'off') return switchTo({ id: 'unsaved', name, project, blobs: new Map() });
      const id = await createProject(name, project);
      await switchTo({ id, name, project, blobs: new Map() });
      flash(`Created “${name}”`);
    },
    async open(id: string) {
      if (id === projectId) return;
      await flushSave();
      const r = await openProject(id);
      if (r) await switchTo(r);
      else flash("Couldn't open that project");
    },
    async duplicate(id: string, name: string) {
      await flushSave();
      await duplicateProject(id, `${name} copy`);
    },
    async rename(id: string, name: string) {
      const n = name.trim() || 'Untitled project';
      if (id === projectId) setProjectName(n);
      else await renameProject(id, n);
    },
    async remove(id: string) {
      // Don't let a pending save bring the deleted project back.
      if (id === projectId) current.current = { ...current.current, id: null };
      await deleteProject(id);
      if (id !== projectId) return;
      const next = (await listProjects())[0];
      const r = next ? await openProject(next.id) : null;
      if (r) await switchTo(r);
      else await projectActions.create('empty');
    },
  };

  const playhead = pstate.frame;
  const selClips = useMemo(
    () => project.clips.filter((c) => editor.selection.includes(c.id)),
    [project.clips, editor.selection],
  );
  // One clip, or one linked group (shown as its picture clip).
  const single: Clip | undefined = useMemo(() => {
    if (selClips.length === 1) return selClips[0];
    const link = selClips[0]?.linkId;
    if (!link || !selClips.every((c) => c.linkId === link)) return undefined;
    return selClips.find((c) => c.kind === 'media' && c.stream === 'video') ?? selClips[0];
  }, [selClips]);

  // -- actions ---------------------------------------------------------------

  const apply = (fn: (p: Project) => Project, select?: string[]) => dispatch({ type: 'apply', fn, select });
  const [transSel, setTransSel] = useState<TransitionRef | null>(null);
  const select = (ids: string[]) => {
    setTransSel(null);
    dispatch({ type: 'select', ids: linked ? withLinked(committed, ids) : ids });
  };
  const selectTransition = (ref: TransitionRef | null) => {
    dispatch({ type: 'select', ids: [] });
    setTransSel(ref);
  };

  /** Set a transition at a clip edge (and the same edge of linked clips). */
  const setEdge = (clipId: string, edge: Edge, type: TransitionType | null, duration: number) => {
    const ids = linked ? withLinked(committed, [clipId]) : [clipId];
    apply((p) => ids.reduce((acc, id) => setEdgeTransition(acc, id, edge, type ? { type, duration } : undefined), p));
  };

  const deleteTransition = () => {
    if (!transSel) return;
    setEdge(transSel.clipId, transSel.edge, null, 0);
    setTransSel(null);
  };

  /** Ctrl+T: a one-second cross dissolve at the clip edge nearest the playhead. */
  /** Live transition length while dragging the inspector's slider. */
  const previewEdge = (clipId: string, edge: Edge, type: TransitionType, duration: number) => {
    const ids = linked ? withLinked(committed, [clipId]) : [clipId];
    dispatch({
      type: 'preview',
      project: ids.reduce((acc, id) => setEdgeTransition(acc, id, edge, { type, duration }), committed),
    });
  };

  const addTransitionAtPlayhead = (type: TransitionType = 'dissolve') => {
    const f = Math.round(playhead);
    const pool = editor.selection.length ? committed.clips.filter((c) => editor.selection.includes(c.id)) : committed.clips;
    let best: { clip: Clip; edge: Edge; d: number } | null = null;
    for (const c of pool) {
      for (const [edge, at] of [['in', c.start], ['out', clipEnd(c)]] as const) {
        const d = Math.abs(at - f);
        if (!best || d < best.d) best = { clip: c, edge, d };
      }
    }
    if (!best) return;
    setEdge(best.clip.id, best.edge, type, committed.fps);
    const ref = transitionOwner(committed, best.clip.id, best.edge);
    if (ref) {
      dispatch({ type: 'select', ids: [] });
      setTransSel(ref);
    }
  };

  /** Razor at a frame: the clip (and linked partners) under the blade. */
  const doBlade = (clipId: string, frame: number) => {
    const ids = new Set(linked ? withLinked(committed, [clipId]) : [clipId]);
    apply((p) => splitAt(p, frame, (c) => ids.has(c.id)));
  };

  const jumpEdit = (dir: 1 | -1) => {
    const f = Math.round(playhead);
    const pts = editPoints(committed).map((x) => Math.min(x, totalFrames(committed) - 1));
    const next = dir > 0 ? pts.find((x) => x > f) : [...pts].reverse().find((x) => x < f);
    if (next !== undefined) player.seek(next);
  };

  const doSplit = () => {
    const f = Math.round(playhead);
    const ids = new Set(editor.selection);
    apply((p) => splitAt(p, f, ids.size ? (c) => ids.has(c.id) : undefined));
  };
  const doDelete = () => {
    if (transSel) return deleteTransition();
    if (!editor.selection.length) return;
    apply((p) => deleteClips(p, editor.selection), []);
  };
  const doCopy = () => {
    const data = copyClips(committed, editor.selection);
    if (data) {
      clipboard.current = data;
      flash(`Copied ${data.clips.length} clip${data.clips.length > 1 ? 's' : ''}`);
    }
  };
  const doPaste = () => {
    const data = clipboard.current;
    if (!data) return;
    const r = pasteClips(committed, data, Math.round(playhead));
    if (r.ids.length) apply(() => r.project, r.ids);
  };

  // The stored file stays until the next app start, so undo can bring it back.
  const removeMediaItem = (m: MediaInfo) => {
    const n = clipsUsingMedia(committed, m.id).length;
    setTransSel(null);
    apply((p) => removeMedia(p, m.id));
    flash(`Removed ${m.name}${n ? ` and ${n} clip${n === 1 ? '' : 's'}` : ''}. Undo with Ctrl+Z.`);
  };

  const addMediaAtPlayhead = (m: MediaInfo) => {
    // Picture goes on a video track and sound on an audio track, linked;
    // the selected clip's track wins over the default one.
    const prefer = single ? { [clipTrackKind(committed, single)]: single.trackId } : {};
    apply((p) => placeMedia(p, m, playhead, prefer).project);
    setBinOpen(false);
  };

  const addTitle = () => {
    const id = newId();
    apply(
      (p) => {
        let proj = p;
        if (!proj.tracks.some((t) => t.kind === 'video')) proj = addTrack(proj, 'video');
        const top = proj.tracks.find((t) => t.kind === 'video')!;
        const clip: TextClip = {
          id, kind: 'text', text: 'Title', trackId: top.id, start: Math.round(playhead), duration: proj.fps * 3,
        };
        return addClip(proj, clip);
      },
      [id],
    );
  };

  /**
   * Add a 3-second focus (zoom) at the playhead. It goes on the lowest free
   * video track above V1, so it zooms the footage but not titles above it.
   */
  const addFocus = () => {
    const id = newId();
    apply(
      (p) => {
        let proj = p;
        const start = Math.round(playhead);
        const duration = proj.fps * 3;
        const free = (trackId: string) =>
          !proj.clips.some((c) => c.trackId === trackId && c.start < start + duration && clipEnd(c) > start);
        const videos = proj.tracks.filter((t) => t.kind === 'video'); // top first
        let track = videos.slice(0, -1).reverse().find((t) => free(t.id));
        if (!track) {
          proj = addTrack(proj, 'video');
          track = proj.tracks[0];
        }
        const clip: FocusClip = {
          id, kind: 'focus', trackId: track.id, start, duration, mode: 'zoom',
          region: { x: 0.25, y: 0.25, w: 0.5, h: 0.5 }, ease: Math.round(proj.fps * 0.5), dim: 0.6,
        };
        return addClip(proj, clip);
      },
      [id],
    );
  };

  /** Import files into the bin; resolves with the ones that worked. */
  const importFiles = async (files: File[], showBin = true): Promise<MediaInfo[]> => {
    const done: MediaInfo[] = [];
    setImporting((n) => n + files.length);
    if (showBin) setBinOpen(true);
    for (const file of files) {
      const id = newId();
      try {
        const info = await probeFile(file, id, file.name, committed.fps);
        if (!info.hasVideo && !info.hasAudio) throw new Error('No playable video or audio track');
        blobs.current.set(id, file);
        const handle = new FileMedia(info, file);
        player.media.set(id, handle);
        visuals.request(handle);
        requestPersistence();
        await saveMediaBlob(id, file).catch((e) => {
          console.warn('Could not save media for autosave', e);
          flash(`${file.name} won't be kept after reload (browser storage is full or unavailable)`);
        });
        apply((p) => ({ ...p, media: { ...p.media, [id]: info } }));
        done.push(info);
      } catch (e) {
        flash(`Couldn't import ${file.name}: ${(e as Error).message}`, 8000);
      } finally {
        setImporting((n) => n - 1);
      }
    }
    return done;
  };
  const onImport = (files: File[]) => void importFiles(files);

  /** Files dropped on the timeline: import them, then place them one after another from `frame`. */
  const importFilesAt = async (files: File[], frame: number, trackId: string | undefined) => {
    const infos = await importFiles(files, false);
    if (!infos.length) return;
    apply((p) => {
      const kind = trackId ? p.tracks.find((t) => t.id === trackId)?.kind : undefined;
      let proj = p;
      let start = frame;
      for (const m of infos) {
        proj = placeMedia(proj, m, start, kind ? { [kind]: trackId } : {}).project;
        start += m.durationFrames;
      }
      return proj;
    });
  };

  // A bin item being dragged (to the timeline).
  const [dragMedia, setDragMedia] = useState<MediaInfo | null>(null);

  // Files dragged from the desktop: dropping anywhere but the timeline (which
  // places them where they land) imports them into the bin.
  const [fileDrag, setFileDrag] = useState(false);
  const importRef = useRef(onImport);
  importRef.current = onImport;
  useEffect(() => {
    const hasFiles = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');
    const inTimeline = (e: DragEvent) => !!(e.target as Element | null)?.closest?.('[data-testid="timeline"]');
    const over = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault(); // else the browser opens the file
      setFileDrag(!inTimeline(e));
    };
    const leave = (e: DragEvent) => {
      if (!e.relatedTarget) setFileDrag(false);
    };
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      setFileDrag(false);
      if (e.defaultPrevented) return; // the timeline took it
      e.preventDefault();
      const files = [...(e.dataTransfer?.files ?? [])];
      if (files.length) importRef.current(files);
    };
    window.addEventListener('dragover', over);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragover', over);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('drop', drop);
    };
  }, []);

  // While a focus clip is selected, the paused viewer shows the whole frame
  // (with the area box) instead of the zoomed result.
  const focusSelected = single?.kind === 'focus' ? single.id : null;
  useEffect(() => player.setFocusBypass(focusSelected), [player, focusSelected]);

  // -- SmartKnob ------------------------------------------------------------

  // SmartKnob Scroll detents: clip edges on tracks whose magnet is on (plus start and end).
  const editFrames = useMemo(() => {
    const snapOff = new Set(committed.tracks.filter((t) => t.snap === false).map((t) => t.id));
    return editPoints(committed, [], (c) => !snapOff.has(c.trackId));
  }, [committed]);
  const knobCtx = useMemo<KnobContext>(
    () => ({
      totalFrames: totalFrames(committed),
      playhead: Math.round(pstate.frame),
      zoom,
      editFrames,
      playing: pstate.playing,
      speed: pstate.playing ? pstate.speed : 0,
    }),
    [committed, pstate.frame, pstate.playing, pstate.speed, zoom, editFrames],
  );
  const knob = useSmartKnob(player, knobCtx, flash);

  const zoomBy = (k: number) => setZoom((z) => Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, z * k)));

  // -- keyboard --------------------------------------------------------------

  const keyActions = useRef<Record<string, () => void>>({});
  keyActions.current = {
    ' ': () => player.toggle(),
    ArrowLeft: () => player.step(-1),
    ArrowRight: () => player.step(1),
    ArrowUp: () => jumpEdit(-1),
    ArrowDown: () => jumpEdit(1),
    Home: () => player.seek(0),
    End: () => player.seek(totalFrames(committed) - 1),
    j: () => player.jog(-1),
    k: () => player.pause(),
    l: () => player.jog(1),
    a: () => setTool('select'),
    i: () => setInspectorOpen((x) => !x),
    b: () => setTool('blade'),
    s: doSplit,
    Delete: doDelete,
    Backspace: doDelete,
    n: () => setSnapping((x) => !x),
    t: addTitle,
    f: addFocus,
    Escape: () => select([]),
    '=': () => zoomBy(1.5),
    '-': () => zoomBy(1 / 1.5),
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Editor shortcuts are off while a dialog (export, settings, projects) is open.
      if (document.querySelector('dialog[open]')) return;
      const el = e.target as HTMLElement;
      const mod = e.metaKey || e.ctrlKey;
      const k = e.key.toLowerCase();
      // Undo and redo work from sliders, checkboxes, color pickers and number
      // boxes too (focus stays on a slider after dragging it). Only text
      // fields keep the browser's own text undo.
      if (mod && (k === 'z' || k === 'y') && !isTextField(el)) {
        e.preventDefault();
        // Commit a half-done edit (a typed number not yet entered) first, so
        // undo takes back what was just being done. Fields commit on blur.
        if (el !== document.body && el.matches('input, select')) {
          el.blur();
          el.focus();
        }
        dispatch({ type: k === 'y' || e.shiftKey ? 'redo' : 'undo' });
        return;
      }
      if (el.closest('input, textarea, select')) return;
      if (mod) {
        if (k === 'z') dispatch({ type: e.shiftKey ? 'redo' : 'undo' });
        else if (k === 'y') dispatch({ type: 'redo' });
        else if (k === 'b') doSplitRef.current();
        else if (k === 't') addTransitionRef.current();
        else if (k === 'l' && e.shiftKey) setLinked((x) => !x);
        else if (k === 'c') doCopyRef.current();
        else if (k === 'v') doPasteRef.current();
        else return;
        e.preventDefault();
        return;
      }
      const fn = keyActions.current[e.key];
      if (fn) {
        e.preventDefault();
        fn();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const doCopyRef = useRef(doCopy);
  doCopyRef.current = doCopy;
  const doPasteRef = useRef(doPaste);
  doPasteRef.current = doPaste;
  const doSplitRef = useRef(doSplit);
  doSplitRef.current = doSplit;
  const addTransitionRef = useRef(addTransitionAtPlayhead);
  addTransitionRef.current = addTransitionAtPlayhead;

  // Name of the clip on screen (top-most visible video track at the playhead).
  const onScreen = useMemo(() => {
    const f = Math.round(playhead);
    for (const t of [...videoTracksBottomUp(project)].reverse()) {
      const top = trackFrameAt(project, t, f).layers.at(-1);
      if (top && top.clip.kind === 'media') return project.media[top.clip.mediaId]?.name ?? null;
    }
    return null;
  }, [project, playhead]);

  const total = totalFrames(project);
  const canUndo = editor.history.past.length > 0;
  const canRedo = editor.history.future.length > 0;
  const mediaList = Object.values(committed.media);
  const clipCounts = useMemo(() => {
    const n = new Map<string, number>();
    for (const c of committed.clips) if (c.kind === 'media') n.set(c.mediaId, (n.get(c.mediaId) ?? 0) + 1);
    return n;
  }, [committed.clips]);

  return (
    <div className={binOpen ? 'app bin-open' : 'app'}>
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true" />
          <span className="brand-name">SmartKnob NLE</span>
          <button
            className="project-btn"
            onClick={() => setProjectsOpen(true)}
            title="Projects: open, create, rename or delete"
            data-testid="projects-open"
          >
            <Icon name="folder" size={14} />
            <span className="project-name">{projectName}</span>
            <span aria-hidden="true">▾</span>
          </button>
        </div>
        <div className="topbar-right">
          <span className={`save-state ${saveState}`} data-testid="save-state">
            {saveState === 'restoring'
              ? 'Restoring…'
              : saveState === 'saving'
                ? 'Saving…'
                : saveState === 'saved'
                  ? 'Saved in this browser'
                  : 'Autosave off'}
          </span>
          <KnobBadge knob={knob} />
          <button
            className="btn primary"
            onClick={() => {
              player.pause();
              setExporting(true);
            }}
            disabled={committed.clips.length === 0}
            data-testid="export-open"
          >
            <Icon name="export" size={15} /> Export
          </button>
        </div>
      </header>

      <div className={inspectorOpen ? 'workspace with-insp' : 'workspace'}>
        <div className="left-col">
        <MediaBin
          media={mediaList}
          fps={committed.fps}
          importing={importing + loadingMedia}
          onImport={onImport}
          onAdd={addMediaAtPlayhead}
          onRemove={removeMediaItem}
          onDragMedia={setDragMedia}
          clipCounts={clipCounts}
          onAddTransition={(type) => {
            addTransitionAtPlayhead(type);
            setBinOpen(false);
          }}
          canAddTransition={committed.clips.length > 0}
        />
          <KnobPanel knob={knob} frame={Math.round(playhead)} fps={committed.fps} />
        </div>
        <Viewer
          player={player}
          state={pstate}
          fps={project.fps}
          totalFrames={total}
          width={project.width}
          height={project.height}
          title="Timeline 1"
          clipName={onScreen}
          onSettings={() => setSettingsOpen(true)}
          focusEdit={
            single?.kind === 'focus'
              ? {
                  region: single.region,
                  lockAspect: single.mode !== 'spotlight',
                  onChange: (region, commit) => {
                    const id = single.id;
                    const update = (c: Clip) => (c.kind === 'focus' && c.id === id ? { ...c, region } : c);
                    if (commit) apply((p) => ({ ...p, clips: p.clips.map(update) }));
                    else dispatch({ type: 'preview', project: { ...committed, clips: committed.clips.map(update) } });
                  },
                }
              : undefined
          }
        />
        {inspectorOpen && (
          <InspectorPanel
            project={project}
            committed={committed}
            projectName={projectName}
            clip={single}
            count={editor.selection.length}
            transition={transSel}
            playhead={Math.round(playhead)}
            onPreviewClip={(update, clipId) =>
              dispatch({
                type: 'preview',
                project: { ...committed, clips: committed.clips.map((c) => (c.id === clipId ? update(c) : c)) },
              })
            }
            onCommitClip={(update, clipId) =>
              apply((p) => {
                const c = p.clips.find((x) => x.id === clipId);
                const next = c && update(c);
                // No change, no undo step.
                if (!c || next === c) return p;
                return { ...p, clips: p.clips.map((x) => (x === c ? next! : x)) };
              })
            }
            onEdge={setEdge}
            onPreviewEdge={previewEdge}
            onSelectTransition={selectTransition}
            onDeleteTransition={deleteTransition}
            onSettings={() => setSettingsOpen(true)}
            onClose={() => setInspectorOpen(false)}
          />
        )}
      </div>

      <div className="toolbar" role="toolbar" aria-label="Edit">
        <button
          className={binOpen ? 'tool media-toggle on' : 'tool media-toggle'}
          onClick={() => setBinOpen((x) => !x)}
          title="Media pool"
        >
          <Icon name="folder" />
        </button>
        <div className="tool-group" role="group" aria-label="Tools">
          <button
            className={tool === 'select' ? 'tool on' : 'tool'}
            aria-pressed={tool === 'select'}
            onClick={() => setTool('select')}
            title="Selection tool (A)"
            data-testid="tool-select"
          >
            <Icon name="pointer" />
          </button>
          <button
            className={tool === 'blade' ? 'tool on' : 'tool'}
            aria-pressed={tool === 'blade'}
            onClick={() => setTool('blade')}
            title="Blade tool: tap a clip to cut it (B)"
            data-testid="tool-blade"
          >
            <Icon name="blade" />
          </button>
        </div>
        <div className="tool-group" role="group" aria-label="Options">
          <button
            className={snapping ? 'tool on' : 'tool'}
            aria-pressed={snapping}
            onClick={() => setSnapping((x) => !x)}
            title="Snapping (N)"
          >
            <Icon name="magnet" />
          </button>
          <button
            className={linked ? 'tool on' : 'tool'}
            aria-pressed={linked}
            onClick={() => setLinked((x) => !x)}
            title="Linked selection: picture and sound edit together (Ctrl+Shift+L)"
            data-testid="tool-linked"
          >
            <Icon name="link" />
          </button>
        </div>
        <div className="tool-group" role="group" aria-label="History">
          <button className="tool" disabled={!canUndo} onClick={() => dispatch({ type: 'undo' })} title="Undo (Ctrl+Z)">
            <Icon name="undo" />
          </button>
          <button className="tool" disabled={!canRedo} onClick={() => dispatch({ type: 'redo' })} title="Redo (Ctrl+Shift+Z)">
            <Icon name="redo" />
          </button>
        </div>
        <div className="tool-group" role="group" aria-label="Edit">
          <button className="tool" onClick={doSplit} title="Split at playhead (Ctrl+B)" data-testid="split">
            <Icon name="split" />
          </button>
          <button className="tool" disabled={!editor.selection.length} onClick={doDelete} title="Delete (Del)">
            <Icon name="trash" />
          </button>
          <button className="tool" disabled={!editor.selection.length} onClick={doCopy} title="Copy (Ctrl+C)">
            <Icon name="copy" />
          </button>
          <button className="tool" disabled={!clipboard.current} onClick={doPaste} title="Paste at playhead (Ctrl+V)">
            <Icon name="paste" />
          </button>
        </div>
        <div className="tool-group" role="group" aria-label="Add">
          <button className="tool" onClick={addTitle} title="Add title at playhead (T)">
            <Icon name="text" />
          </button>
          <button
            className="tool"
            onClick={addFocus}
            title="Add a focus at the playhead: zoom into or spotlight part of the picture (F)"
            data-testid="add-focus"
          >
            <Icon name="focus" />
          </button>
          <button
            className="tool"
            onClick={() => addTransitionAtPlayhead()}
            disabled={committed.clips.length === 0}
            title="Add a cross dissolve at the nearest cut (Ctrl+T)"
            data-testid="add-transition"
          >
            <Icon name="transition" />
          </button>
          <button className="tool labeled" onClick={() => apply((p) => addTrack(p, 'video'))} title="Add video track">
            <Icon name="plus" size={14} /> V
          </button>
          <button className="tool labeled" onClick={() => apply((p) => addTrack(p, 'audio'))} title="Add audio track">
            <Icon name="plus" size={14} /> A
          </button>
        </div>
        <button
          className={inspectorOpen ? 'tool on insp-toggle' : 'tool insp-toggle'}
          aria-pressed={inspectorOpen}
          onClick={() => setInspectorOpen((x) => !x)}
          title="Inspector: attributes and transitions of the selection (I)"
          data-testid="toggle-inspector"
        >
          <Icon name="sliders" />
        </button>
        <div className="zoom" role="group" aria-label="Timeline zoom">
          <button className="tool" onClick={() => zoomBy(1 / 1.5)} title="Zoom out (-)">
            <Icon name="minus" />
          </button>
          <input
            id="timeline-zoom"
            type="range"
            min={Math.log(ZOOM_MIN)}
            max={Math.log(ZOOM_MAX)}
            step={0.01}
            value={Math.log(zoom)}
            onChange={(e) => setZoom(Math.exp(Number(e.target.value)))}
            aria-label="Timeline zoom"
          />
          <button className="tool" onClick={() => zoomBy(1.5)} title="Zoom in (=)">
            <Icon name="plus" />
          </button>
        </div>
      </div>


      <div className="timeline-wrap" ref={timelineWrap}>
        <Timeline
          project={project}
          base={committed}
          selection={editor.selection}
          zoom={zoom}
          playhead={playhead}
          playing={pstate.playing}
          snapping={snapping}
          linked={linked}
          tool={tool}
          onSeek={(f) => player.seek(f)}
          onZoom={(z) => setZoom(Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, z)))}
          onSelect={select}
          selectedTransition={transSel}
          onSelectTransition={selectTransition}
          onBlade={doBlade}
          onPreview={(p) => dispatch({ type: 'preview', project: p })}
          onCommitPreview={() => dispatch({ type: 'commitPreview' })}
          onTrackChange={(id, patch) => apply((p) => updateTrack(p, id, patch))}
          onTrackView={(id, patch) => dispatch({ type: 'view', fn: (p) => updateTrack(p, id, patch) })}
          onRemoveTrack={(id) => apply((p) => removeTrack(p, id))}
          onInsertTrack={(id, where) => apply((p) => insertTrack(p, id, where).project)}
          onMoveTrack={(id, to) => apply((p) => moveTrack(p, id, to))}
          dragMedia={dragMedia}
          onDropFiles={(files, frame, trackId) => void importFilesAt(files, frame, trackId)}
        />
      </div>

      {settingsOpen && (
        <SettingsDialog
          project={committed}
          onClose={() => setSettingsOpen(false)}
          onApply={(w, h, fps) => {
            const k = fps / committed.fps;
            const p = setResolution(changeFrameRate(committed, fps), w, h);
            if (p === committed) return;
            player.pause();
            apply(() => p);
            player.seek(Math.round(playhead * k));
            if (k !== 1) setZoom((z) => z / k);
          }}
        />
      )}


      {projectsOpen && (
        <ProjectsDialog
          currentId={projectId}
          currentName={projectName}
          onClose={() => setProjectsOpen(false)}
          onCreate={async (kind) => {
            await projectActions.create(kind);
            setProjectsOpen(false);
          }}
          onOpen={async (id) => {
            await projectActions.open(id);
            setProjectsOpen(false);
          }}
          onDuplicate={projectActions.duplicate}
          onRename={projectActions.rename}
          onDelete={projectActions.remove}
          flushSave={flushSave}
        />
      )}

      {exporting && <ExportDialog project={committed} media={player.media} onClose={() => setExporting(false)} />}

      <EnvironmentBanner />

      {fileDrag && (
        <div className="file-drop" data-testid="file-drop">
          Drop to import into the media bin, or onto the timeline to place it
        </div>
      )}
      {status && (
        <div className="toast" role="status">
          {status}
        </div>
      )}
    </div>
  );
}

const MODE_LABEL = { scroll: 'Scroll', frames: 'Frames', speed: 'Speed' } as const;

function KnobBadge({ knob }: { knob: ReturnType<typeof useSmartKnob> }) {
  if (knob.status === 'unavailable') {
    return (
      <span className="knob-badge off" title="Connecting a SmartKnob needs Web Serial (Chrome or Edge on a computer)">
        <Icon name="knob" size={16} /> <span className="knob-text">No Web Serial</span>
      </span>
    );
  }
  if (knob.status !== 'connected') {
    return (
      <button
        className="btn"
        onClick={() => void knob.connect()}
        disabled={knob.status === 'connecting'}
        data-testid="knob-connect"
      >
        <Icon name="knob" size={16} /> <span className="knob-text">{knob.status === 'connecting' ? 'Connecting…' : 'Connect knob'}</span>
      </button>
    );
  }
  return (
    <span className={`knob-badge mode-${knob.mode}`} data-testid="knob-mode" data-mode={knob.mode}>
      <span className="knob-led" aria-hidden="true" />
      <span className="knob-text">
        {MODE_LABEL[knob.mode]}
        {knob.mode === 'speed' && knob.speed !== 0 ? ` ${knob.speed}×` : ''}
      </span>
      <button className="flag" title="Disconnect knob" onClick={knob.disconnect}>
        <Icon name="close" size={12} />
      </button>
    </span>
  );
}

const NON_TEXT_INPUTS = new Set(['range', 'checkbox', 'radio', 'color', 'number', 'button', 'submit', 'reset', 'file']);

/** Whether keyboard focus is somewhere you type text (which has its own undo). */
function isTextField(el: HTMLElement): boolean {
  if (el.isContentEditable || el instanceof HTMLTextAreaElement) return true;
  return el instanceof HTMLInputElement && !NON_TEXT_INPUTS.has(el.type);
}
