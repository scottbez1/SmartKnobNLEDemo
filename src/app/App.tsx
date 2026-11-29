import { useCallback, useEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore } from 'react';
import {
  addClip,
  addTrack,
  changeFrameRate,
  clipTrackKind,
  copyClips,
  deleteClips,
  editPoints,
  emptyProject,
  newId,
  pasteClips,
  removeTrack,
  setResolution,
  setTransition,
  splitAt,
  totalFrames,
  updateTrack,
  type ClipboardData,
} from '../core/timeline.ts';
import type { Clip, MediaInfo, Project, TextClip, TransitionType } from '../core/types.ts';
import { demoProject } from '../demo.ts';
import { Player } from '../engine/player.ts';
import { FileMedia, probeFile, SyntheticMedia } from '../media/sources.ts';
import { loadSaved, requestPersistence, saveMediaBlob, saveProject } from '../persist/autosave.ts';
import { editorReducer, initEditor } from './editorState.ts';
import { ExportDialog } from './ExportDialog.tsx';
import { SettingsDialog } from './SettingsDialog.tsx';
import { useSmartKnob } from './useSmartKnob.ts';
import type { KnobContext } from '../smartknob/controller.ts';
import { Icon } from './icons.tsx';
import { MediaBin } from './MediaBin.tsx';
import { Timeline, transitionName } from './Timeline.tsx';
import { Viewer } from './Viewer.tsx';

const ZOOM_MIN = 0.05;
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
  const [binOpen, setBinOpen] = useState(false);
  const clipboard = useRef<ClipboardData | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const timelineWrap = useRef<HTMLDivElement>(null);
  const [exporting, setExporting] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [saveState, setSaveState] = useState<'restoring' | 'saved' | 'saving' | 'off'>('restoring');

  // Keep a decoder handle for every media item.
  const [loadingMedia, setLoadingMedia] = useState(0);
  const fetching = useRef(new Set<string>());
  useEffect(() => {
    let added = false;
    for (const m of Object.values(project.media)) {
      if (player.media.has(m.id)) continue;
      if (m.source.type === 'synthetic') player.media.set(m.id, new SyntheticMedia(m, m.source.preset, project.fps));
      else if (m.source.type === 'url') {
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
            player.media.set(m.id, new FileMedia(m, blob));
            player.mediaReady(m.id);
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
        player.media.set(m.id, new FileMedia(m, blob));
      }
      added = true;
    }
    player.setProject(project);
    if (added) player.requestRender(true);
  }, [project, player]); // eslint-disable-line react-hooks/exhaustive-deps

  const flash = useCallback((msg: string) => {
    setStatus(msg);
    window.setTimeout(() => setStatus((s) => (s === msg ? null : s)), 3500);
  }, []);

  // Fit the whole timeline on first load and when a new project loads.
  const fitZoom = useCallback((p: Project) => {
    const w = timelineWrap.current?.clientWidth ?? 800;
    const head = w <= 720 ? 72 : 88;
    setZoom(Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, (w - head - 24) / (totalFrames(p) * 1.05))));
  }, []);
  useEffect(() => fitZoom(committed), []); // eslint-disable-line react-hooks/exhaustive-deps

  // Restore the autosaved project, if any.
  useEffect(() => {
    let cancelled = false;
    loadSaved()
      .then((r) => {
        if (cancelled || !r) return;
        for (const [id, blob] of r.blobs) blobs.current.set(id, blob);
        dispatch({ type: 'load', project: r.project });
        fitZoom(r.project);
      })
      .then(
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
    if (saveState === 'restoring' || saveState === 'off') return;
    setSaveState('saving');
    const t = window.setTimeout(() => {
      saveProject(committed).then(
        () => setSaveState('saved'),
        (e) => {
          console.warn('Autosave failed', e);
          setSaveState('off');
        },
      );
    }, 400);
    return () => window.clearTimeout(t);
  }, [committed]); // eslint-disable-line react-hooks/exhaustive-deps

  const playhead = pstate.frame;
  const selClips = useMemo(
    () => project.clips.filter((c) => editor.selection.includes(c.id)),
    [project.clips, editor.selection],
  );
  const single: Clip | undefined = selClips.length === 1 ? selClips[0] : undefined;

  // -- actions ---------------------------------------------------------------

  const apply = (fn: (p: Project) => Project, select?: string[]) => dispatch({ type: 'apply', fn, select });

  const doSplit = () => {
    const f = Math.round(playhead);
    const ids = new Set(editor.selection);
    apply((p) => splitAt(p, f, ids.size ? (c) => ids.has(c.id) : undefined));
  };
  const doDelete = () => {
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

  const defaultTrack = (p: Project, kind: 'video' | 'audio'): string | undefined => {
    const sel = single && p.tracks.find((t) => t.id === single.trackId && t.kind === kind);
    if (sel) return sel.id;
    const list = p.tracks.filter((t) => t.kind === kind);
    // Video goes on the bottom video track (V1), audio on the first audio track.
    return kind === 'video' ? list[list.length - 1]?.id : list[0]?.id;
  };

  const addMediaAtPlayhead = (m: MediaInfo) => {
    apply((p) => {
      const kind = m.hasVideo ? 'video' : 'audio';
      let proj = p;
      let trackId = defaultTrack(proj, kind);
      if (!trackId) {
        proj = addTrack(proj, kind);
        trackId = defaultTrack(proj, kind)!;
      }
      const clip: Clip = {
        id: newId(), kind: 'media', mediaId: m.id, trackId, start: Math.round(playhead), duration: m.durationFrames, sourceIn: 0,
      };
      return addClip(proj, clip);
    });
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

  const onImport = async (files: File[]) => {
    setImporting((n) => n + files.length);
    setBinOpen(true);
    for (const file of files) {
      const id = newId();
      try {
        const info = await probeFile(file, id, file.name, committed.fps);
        if (!info.hasVideo && !info.hasAudio) throw new Error('No playable video or audio track');
        blobs.current.set(id, file);
        player.media.set(id, new FileMedia(info, file));
        requestPersistence();
        await saveMediaBlob(id, file).catch((e) => {
          console.warn('Could not save media for autosave', e);
          flash(`${file.name} won't be kept after reload (browser storage is full or unavailable)`);
        });
        apply((p) => ({ ...p, media: { ...p.media, [id]: info } }));
      } catch (e) {
        flash(`Couldn't import ${file.name}: ${(e as Error).message}`);
      } finally {
        setImporting((n) => n - 1);
      }
    }
  };

  // Replacing the project is undoable, so no confirmation step is needed.
  const loadProject = (p: Project, what: string) => {
    player.pause();
    apply(() => p, []);
    player.seek(0);
    fitZoom(p);
    setBinOpen(false);
    flash(`${what}. Undo to get your previous project back.`);
  };

  // -- SmartKnob ------------------------------------------------------------

  const editFrames = useMemo(() => editPoints(committed), [committed]);
  const knobCtx = useMemo<KnobContext>(
    () => ({
      totalFrames: totalFrames(committed),
      playhead: Math.round(pstate.frame),
      zoom,
      editFrames,
      playing: pstate.playing,
    }),
    [committed, pstate.frame, pstate.playing, zoom, editFrames],
  );
  const knob = useSmartKnob(player, knobCtx, flash);

  const zoomBy = (k: number) => setZoom((z) => Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, z * k)));

  // -- keyboard --------------------------------------------------------------

  const keyActions = useRef<Record<string, () => void>>({});
  keyActions.current = {
    ' ': () => player.toggle(),
    ArrowLeft: () => player.seek(Math.round(playhead) - 1),
    ArrowRight: () => player.seek(Math.round(playhead) + 1),
    Home: () => player.seek(0),
    End: () => player.seek(totalFrames(committed) - 1),
    s: doSplit,
    b: doSplit,
    Delete: doDelete,
    Backspace: doDelete,
    n: () => setSnapping((x) => !x),
    t: addTitle,
    '=': () => zoomBy(1.5),
    '-': () => zoomBy(1 / 1.5),
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest('input, textarea, select')) return;
      const mod = e.metaKey || e.ctrlKey;
      if (mod) {
        const k = e.key.toLowerCase();
        if (k === 'z') dispatch({ type: e.shiftKey ? 'redo' : 'undo' });
        else if (k === 'y') dispatch({ type: 'redo' });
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

  const total = totalFrames(project);
  const canUndo = editor.history.past.length > 0;
  const canRedo = editor.history.future.length > 0;
  const mediaList = Object.values(committed.media);

  return (
    <div className={binOpen ? 'app bin-open' : 'app'}>
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true" />
          <span className="brand-name">SmartKnob NLE</span>
        </div>
        <div className="topbar-right">
          <button
            className="btn ghost meta-btn"
            onClick={() => setSettingsOpen(true)}
            title="Project settings: timeline size and frame rate"
            data-testid="settings-open"
          >
            {committed.width}×{committed.height} · {committed.fps} fps
          </button>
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
            <Icon name="export" size={16} /> Export
          </button>
        </div>
      </header>

      <div className="workspace">
        <MediaBin
          media={mediaList}
          fps={committed.fps}
          importing={importing + loadingMedia}
          onImport={onImport}
          onAdd={addMediaAtPlayhead}
          onLoadDemo={() => loadProject(demoProject(), 'Loaded the demo project')}
          onNew={() => loadProject(emptyProject(30, 1280, 720), 'Started a new project')}
        />
        <Viewer
          player={player}
          state={pstate}
          fps={project.fps}
          totalFrames={total}
          width={project.width}
          height={project.height}
        />
      </div>

      <div className="toolbar" role="toolbar" aria-label="Edit">
        <button className={binOpen ? 'tool media-toggle on' : 'tool media-toggle'} onClick={() => setBinOpen((x) => !x)}>
          <Icon name="folder" /> <span>Media</span>
        </button>
        <span className="tool-sep media-toggle" />
        <button className="tool" disabled={!canUndo} onClick={() => dispatch({ type: 'undo' })} title="Undo (Ctrl+Z)">
          <Icon name="undo" /> <span>Undo</span>
        </button>
        <button className="tool" disabled={!canRedo} onClick={() => dispatch({ type: 'redo' })} title="Redo (Ctrl+Shift+Z)">
          <Icon name="redo" /> <span>Redo</span>
        </button>
        <span className="tool-sep" />
        <button className="tool" onClick={doSplit} title="Split at playhead (S)" data-testid="split">
          <Icon name="split" /> <span>Split</span>
        </button>
        <button className="tool" disabled={!editor.selection.length} onClick={doDelete} title="Delete (Del)">
          <Icon name="trash" /> <span>Delete</span>
        </button>
        <button className="tool" disabled={!editor.selection.length} onClick={doCopy} title="Copy (Ctrl+C)">
          <Icon name="copy" /> <span>Copy</span>
        </button>
        <button className="tool" disabled={!clipboard.current} onClick={doPaste} title="Paste at playhead (Ctrl+V)">
          <Icon name="paste" /> <span>Paste</span>
        </button>
        <span className="tool-sep" />
        <button
          className={snapping ? 'tool on' : 'tool'}
          aria-pressed={snapping}
          onClick={() => setSnapping((x) => !x)}
          title="Snapping (N)"
        >
          <Icon name="magnet" /> <span>Snap</span>
        </button>
        <button className="tool" onClick={addTitle} title="Add title at playhead (T)">
          <Icon name="text" /> <span>Title</span>
        </button>
        <button className="tool" onClick={() => apply((p) => addTrack(p, 'video'))} title="Add video track">
          <Icon name="plus" /> <span>Video track</span>
        </button>
        <button className="tool" onClick={() => apply((p) => addTrack(p, 'audio'))} title="Add audio track">
          <Icon name="plus" /> <span>Audio track</span>
        </button>
        <span className="tool-sep" />
        <button className="tool icon-only" onClick={() => zoomBy(1 / 1.5)} title="Zoom out (-)">
          <Icon name="minus" />
        </button>
        <button className="tool icon-only" onClick={() => zoomBy(1.5)} title="Zoom in (=)">
          <Icon name="plus" />
        </button>
      </div>

      {single ? (
        <ClipBar
          clip={single}
          fps={committed.fps}
          canTransition={clipTrackKind(committed, single) === 'video'}
          onTransition={(type, duration) =>
            apply((p) => setTransition(p, single.id, type ? { type, duration } : undefined))
          }
          onText={(text) =>
            apply((p) => ({
              ...p,
              clips: p.clips.map((c) => (c.id === single.id && c.kind === 'text' ? { ...c, text } : c)),
            }))
          }
        />
      ) : (
        <div className="clipbar empty">
          {editor.selection.length > 1
            ? `${editor.selection.length} clips selected`
            : 'Tap a clip to select it, then drag to move or pull its edges to trim.'}
        </div>
      )}

      <div className="timeline-wrap" ref={timelineWrap}>
        <Timeline
          project={project}
          base={committed}
          selection={editor.selection}
          zoom={zoom}
          playhead={playhead}
          playing={pstate.playing}
          snapping={snapping}
          onSeek={(f) => player.seek(f)}
          onSelect={(ids) => dispatch({ type: 'select', ids })}
          onPreview={(p) => dispatch({ type: 'preview', project: p })}
          onCommitPreview={() => dispatch({ type: 'commitPreview' })}
          onTrackChange={(id, patch) => apply((p) => updateTrack(p, id, patch))}
          onRemoveTrack={(id) => apply((p) => removeTrack(p, id))}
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

      {exporting && <ExportDialog project={committed} media={player.media} onClose={() => setExporting(false)} />}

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

const TRANSITIONS: TransitionType[] = ['dissolve', 'dipBlack', 'dipWhite'];

function ClipBar(props: {
  clip: Clip;
  fps: number;
  canTransition: boolean;
  onTransition(type: TransitionType | null, duration: number): void;
  onText(text: string): void;
}) {
  const { clip, fps } = props;
  const t = clip.transitionIn;
  const dur = t?.duration ?? Math.round(fps * 0.67);
  return (
    <div className="clipbar" aria-label="Selected clip">
      {clip.kind === 'text' && (
        <label className="field grow">
          <span>Text</span>
          <input
            id="clip-text"
            key={clip.id}
            defaultValue={clip.text}
            onBlur={(e) => e.target.value !== clip.text && props.onText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
          />
        </label>
      )}
      {props.canTransition && (
        <>
          <label className="field">
            <span>Transition in</span>
            <select
              id="clip-transition"
              value={t?.type ?? ''}
              onChange={(e) => props.onTransition((e.target.value || null) as TransitionType | null, dur)}
            >
              <option value="">None</option>
              {TRANSITIONS.map((x) => (
                <option key={x} value={x}>
                  {transitionName(x)}
                </option>
              ))}
            </select>
          </label>
          {t && (
            <label className="field">
              <span>Frames</span>
              <input
                id="clip-transition-frames"
                type="number"
                min={2}
                max={240}
                value={t.duration}
                onChange={(e) => {
                  const n = Math.max(2, Math.min(240, Number(e.target.value) || 2));
                  props.onTransition(t.type, n);
                }}
              />
            </label>
          )}
        </>
      )}
    </div>
  );
}
