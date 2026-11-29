import { useRef, useSyncExternalStore } from 'react';
import type { MediaInfo } from '../core/types.ts';
import { visuals } from '../media/visuals.ts';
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
  useSyncExternalStore(visuals.subscribe, visuals.getVersion);
  const credits = [
    ...new Set(media.flatMap((m) => (m.source.type === 'url' && m.source.credit ? [m.source.credit] : []))),
  ];
  return (
    <section className="bin panel" aria-label="Media pool">
      <header className="panel-head">
        <h2>Media Pool</h2>
        <div className="bin-actions">
          <button className="chip" onClick={() => inputRef.current?.click()} title="Import video or audio files">
            <Icon name="upload" size={14} /> Import
          </button>
          <button className="chip" onClick={onLoadDemo} title="Replace the project with the demo">
            Demo
          </button>
          <button className="chip" onClick={onNew} title="Start an empty project">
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
      {importing > 0 && (
        <p className="bin-note">
          Loading {importing} file{importing > 1 ? 's' : ''}…
        </p>
      )}
      {media.length === 0 && importing === 0 && (
        <p className="bin-note">Import MP4, WebM or audio files, or load the demo project.</p>
      )}
      <ul className="bin-grid">
        {media.map((m) => {
          const poster = visuals.get(m.id)?.thumbs[0]?.url;
          return (
            <li key={m.id}>
              <button className="bin-card" onClick={() => onAdd(m)} title={`Add ${m.name} at the playhead`}>
                <span className={`bin-thumb ${m.hasVideo ? 'video' : 'audio'}`}>
                  {poster ? (
                    <img src={poster} alt="" draggable={false} />
                  ) : (
                    <Icon name={m.hasVideo ? 'film' : 'wave'} size={22} />
                  )}
                  <span className="bin-dur">{shortDuration(m.durationFrames, fps)}</span>
                  <span className="bin-add">
                    <Icon name="plus" size={14} />
                  </span>
                </span>
                <span className="bin-name">{m.name}</span>
              </button>
            </li>
          );
        })}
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
