import { useEffect, useRef, useState } from 'react';
import { listProjects, storageUsage, type ProjectSummary } from '../persist/autosave.ts';
import { shortDuration } from './format.ts';
import { Icon } from './icons.tsx';

interface Props {
  currentId: string | null;
  currentName: string;
  onClose(): void;
  onCreate(kind: 'empty' | 'demo'): Promise<void>;
  onOpen(id: string): Promise<void>;
  onDuplicate(id: string, name: string): Promise<void>;
  onRename(id: string, name: string): Promise<void>;
  onDelete(id: string): Promise<void>;
  /** Save the open project first so the list is up to date. */
  flushSave(): Promise<void>;
}

function ago(t: number): string {
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} h ago`;
  return new Date(t).toLocaleDateString();
}

function bytes(n: number): string {
  if (n < 1e6) return `${Math.round(n / 1e3)} KB`;
  if (n < 1e9) return `${(n / 1e6).toFixed(n < 1e7 ? 1 : 0)} MB`;
  return `${(n / 1e9).toFixed(1)} GB`;
}

export function ProjectsDialog(props: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [usage, setUsage] = useState<{ usage: number; quota: number } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = async () => {
    await props.flushSave();
    setProjects(await listProjects().catch(() => []));
    setUsage(await storageUsage());
  };

  useEffect(() => {
    ref.current?.showModal();
    void refresh();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const close = () => {
    ref.current?.close();
    props.onClose();
  };

  const run = async (fn: () => Promise<void>, thenRefresh = true) => {
    setBusy(true);
    try {
      await fn();
      if (thenRefresh) await refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <dialog
      ref={ref}
      className="export projects"
      onCancel={(e) => (e.preventDefault(), close())}
      aria-label="Projects"
      data-testid="projects-dialog"
    >
      <header>
        <h2>Projects</h2>
        <button className="icon-btn" onClick={close} title="Close">
          <Icon name="close" />
        </button>
      </header>

      <div className="projects-new">
        <button className="btn primary" disabled={busy} onClick={() => run(() => props.onCreate('empty'), false)}>
          <Icon name="plus" size={14} /> New project
        </button>
        <button className="btn" disabled={busy} onClick={() => run(() => props.onCreate('demo'), false)}>
          New demo project
        </button>
      </div>

      {projects === null ? (
        <p className="export-note">Loading…</p>
      ) : projects.length === 0 ? (
        <p className="export-note">No saved projects. Autosave may be unavailable in this browser.</p>
      ) : (
        <ul className="project-list">
          {projects.map((p) => {
            const isCurrent = p.id === props.currentId;
            const name = isCurrent ? props.currentName : p.name;
            return (
              <li key={p.id} className={isCurrent ? 'project-row current' : 'project-row'} data-testid="project-row">
                <div className="project-main">
                  <input
                    className="project-title"
                    id={`project-name-${p.id}`}
                    aria-label="Project name"
                    defaultValue={name}
                    key={name}
                    onBlur={(e) => e.target.value !== name && void run(() => props.onRename(p.id, e.target.value))}
                    onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
                  />
                  <span className="project-meta">
                    {isCurrent ? 'Open now · ' : ''}
                    {p.clips} clip{p.clips === 1 ? '' : 's'} · {shortDuration(p.frames, p.fps)} · {p.width}×{p.height}{' '}
                    {p.fps} fps · edited {ago(p.savedAt)}
                  </span>
                </div>
                <div className="project-actions">
                  {!isCurrent && (
                    <button className="chip" disabled={busy} onClick={() => run(() => props.onOpen(p.id), false)}>
                      Open
                    </button>
                  )}
                  <button
                    className="chip"
                    disabled={busy}
                    onClick={() => run(() => props.onDuplicate(p.id, name))}
                    title="Make a copy"
                  >
                    Duplicate
                  </button>
                  {confirmDelete === p.id ? (
                    <button
                      className="chip danger"
                      disabled={busy}
                      onClick={() => run(() => props.onDelete(p.id))}
                      data-testid="confirm-delete"
                    >
                      Delete for good
                    </button>
                  ) : (
                    <button
                      className="chip"
                      disabled={busy}
                      onClick={() => setConfirmDelete(p.id)}
                      title="Delete this project"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <p className="export-note small">
        Projects and imported files are saved in this browser only (IndexedDB), not uploaded anywhere.
        {usage && (
          <>
            {' '}
            Using {bytes(usage.usage)} of about {bytes(usage.quota)} available to this site.
          </>
        )}{' '}
        Clearing site data deletes them; on iPhone and iPad, Safari may clear them after 7 days without a visit.
      </p>
    </dialog>
  );
}
