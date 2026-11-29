import { useRef } from 'react';
import type { MediaInfo } from '../core/types.ts';
import { shortDuration } from './format.ts';
import { Icon } from './icons.tsx';

interface Props {
  media: MediaInfo[];
  fps: number;
  importing: number;
  onImport(files: File[]): void;
  onAdd(m: MediaInfo): void;
  onLoadDemo(): void;
  onNew(): void;
}

export function MediaBin({ media, fps, importing, onImport, onAdd, onLoadDemo, onNew }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const credits = [...new Set(media.flatMap((m) => (m.source.type === 'url' && m.source.credit ? [m.source.credit] : [])))];
  return (
    <section className="bin" aria-label="Media">
      <header className="bin-head">
        <h2>Media</h2>
        <div className="bin-actions">
          <button className="btn" onClick={() => inputRef.current?.click()}>
            <Icon name="upload" size={16} /> Import
          </button>
          <button className="btn ghost" onClick={onLoadDemo} title="Replace the project with the demo">
            <Icon name="sparkle" size={16} /> Demo
          </button>
          <button className="btn ghost" onClick={onNew} title="Start an empty project">
            New
          </button>
        </div>
        <input
          id="media-import"
          ref={inputRef}
          type="file"
          accept="video/mp4,video/webm,video/quicktime,audio/*"
          multiple
          hidden
          onChange={(e) => {
            const files = [...(e.target.files ?? [])];
            e.target.value = '';
            if (files.length) onImport(files);
          }}
        />
      </header>
      {importing > 0 && <p className="bin-note">Loading {importing} file{importing > 1 ? 's' : ''}…</p>}
      {media.length === 0 && importing === 0 && (
        <p className="bin-note">Import MP4, WebM or audio files, or load the demo project.</p>
      )}
      <ul className="bin-list">
        {media.map((m) => (
          <li key={m.id}>
            <button className="bin-item" onClick={() => onAdd(m)} title="Add at playhead">
              <span className={`bin-kind ${m.hasVideo ? 'video' : 'audio'}`}>
                <Icon name={m.hasVideo ? 'film' : 'wave'} size={16} />
              </span>
              <span className="bin-name">{m.name}</span>
              <span className="bin-dur">{shortDuration(m.durationFrames, fps)}</span>
              <span className="bin-add">
                <Icon name="plus" size={14} />
              </span>
            </button>
          </li>
        ))}
      </ul>
      {credits.length > 0 && (
        <p className="bin-credit">
          {credits.map((c) => (
            <span key={c}>{c}</span>
          ))}
        </p>
      )}
    </section>
  );
}
