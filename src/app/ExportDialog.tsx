import { useEffect, useRef, useState } from 'react';
import type { Project } from '../core/types.ts';
import { ExportCancelled, exportProject, type ExportFormat, type ExportResult } from '../engine/export.ts';
import type { MediaRegistry } from '../engine/render.ts';
import { Icon } from './icons.tsx';

interface Props {
  project: Project;
  media: MediaRegistry;
  onClose(): void;
}

type Phase =
  | { kind: 'idle' }
  | { kind: 'running'; fraction: number; stage: string }
  | { kind: 'done'; result: ExportResult; url: string; seconds: number }
  | { kind: 'error'; message: string };

export function ExportDialog({ project, media, onClose }: Props) {
  const [format, setFormat] = useState<ExportFormat>('mp4');
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const abortRef = useRef<AbortController | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    dialogRef.current?.showModal();
    return () => abortRef.current?.abort();
  }, []);
  useEffect(() => () => void (phase.kind === 'done' && URL.revokeObjectURL(phase.url)), [phase]);

  const supported = typeof VideoEncoder !== 'undefined';

  const start = async () => {
    const ac = new AbortController();
    abortRef.current = ac;
    const t0 = performance.now();
    setPhase({ kind: 'running', fraction: 0, stage: 'Starting' });
    try {
      const result = await exportProject(
        project,
        media,
        format,
        (fraction, stage) => setPhase({ kind: 'running', fraction, stage }),
        ac.signal,
      );
      setPhase({
        kind: 'done',
        result,
        url: URL.createObjectURL(result.blob),
        seconds: (performance.now() - t0) / 1000,
      });
    } catch (e) {
      if (e instanceof ExportCancelled) setPhase({ kind: 'idle' });
      else setPhase({ kind: 'error', message: (e as Error).message || String(e) });
    }
  };

  const close = () => {
    abortRef.current?.abort();
    dialogRef.current?.close();
    onClose();
  };

  return (
    <dialog ref={dialogRef} className="export" onCancel={(e) => (e.preventDefault(), close())} aria-label="Export">
      <header>
        <h2>Export</h2>
        <button className="icon-btn" onClick={close} title="Close">
          <Icon name="close" />
        </button>
      </header>

      {!supported && (
        <p className="export-note warn">
          This browser doesn't support WebCodecs video encoding. Use a recent Chrome, Edge or Safari to export.
        </p>
      )}

      {(phase.kind === 'idle' || phase.kind === 'error') && (
        <>
          <fieldset className="export-formats">
            <legend>Format</legend>
            {(['mp4', 'webm'] as const).map((f) => (
              <label key={f} className={format === f ? 'on' : ''}>
                <input type="radio" name="format" value={f} checked={format === f} onChange={() => setFormat(f)} />
                {f.toUpperCase()}
              </label>
            ))}
          </fieldset>
          <p className="export-note">
            {project.width}×{project.height} at {project.fps} fps. Every frame is rendered exactly, so this can take
            longer than real time.
          </p>
          {phase.kind === 'error' && <p className="export-note warn">Export failed: {phase.message}</p>}
          <button className="btn primary" disabled={!supported} onClick={start} data-testid="export-start">
            <Icon name="export" size={16} /> Export {format.toUpperCase()}
          </button>
        </>
      )}

      {phase.kind === 'running' && (
        <>
          <p className="export-note">
            {phase.stage}… {Math.round(phase.fraction * 100)}%
          </p>
          <progress max={1} value={phase.fraction} />
          <button className="btn" onClick={() => abortRef.current?.abort()}>
            Cancel
          </button>
        </>
      )}

      {phase.kind === 'done' && (
        <>
          <video src={phase.url} controls playsInline className="export-video" data-testid="export-video" />
          <p className="export-note">
            {(phase.result.blob.size / 1e6).toFixed(1)} MB · video {phase.result.videoCodec}
            {phase.result.audioCodec ? ` · audio ${phase.result.audioCodec}` : ' · no audio'} · took{' '}
            {phase.seconds.toFixed(1)}s
          </p>
          <div className="export-actions">
            <a className="btn primary" href={phase.url} download={phase.result.fileName}>
              <Icon name="export" size={16} /> Download {phase.result.fileName}
            </a>
            <button className="btn" onClick={() => setPhase({ kind: 'idle' })}>
              Export again
            </button>
          </div>
          <p className="export-note small">
            If the download doesn't start, the page is probably embedded in a viewer that blocks downloads. Open the
            editor in its own browser tab instead.
          </p>
        </>
      )}
    </dialog>
  );
}
