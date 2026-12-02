import { useRef, useState, useSyncExternalStore } from 'react';
import type { MediaInfo, TransitionType } from '../core/types.ts';
import { TRANSITION_TYPES, TransitionSwatch } from './InspectorPanel.tsx';
import { transitionName } from './Timeline.tsx';
import { visuals } from '../media/visuals.ts';
import { shortDuration } from './format.ts';
import { Icon } from './icons.tsx';

interface Props {
  media: MediaInfo[];
  fps: number;
  importing: number;
  onImport(files: File[]): void;
  onAdd(m: MediaInfo): void;
  /** Add a transition at the nearest cut (or the selected clip's nearest edge). */
  onAddTransition(type: TransitionType): void;
  canAddTransition: boolean;
}

const TRANSITION_HINTS: Record<TransitionType, string> = {
  dissolve: 'Blend one shot into the next. At a clip start or end, fades in or out.',
  dipBlack: 'Fade to black, then up into the next shot.',
  dipWhite: 'Flash to white, then into the next shot.',
};

export function MediaBin({ media, fps, importing, onImport, onAdd, onAddTransition, canAddTransition }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<'media' | 'transitions'>('media');
  useSyncExternalStore(visuals.subscribe, visuals.getVersion);
  const credits = [
    ...new Set(media.flatMap((m) => (m.source.type === 'url' && m.source.credit ? [m.source.credit] : []))),
  ];
  return (
    <section className="bin panel" aria-label="Media pool">
      <header className="panel-head">
        <div className="tabs" role="tablist" aria-label="Library">
          <button role="tab" aria-selected={tab === 'media'} className={tab === 'media' ? 'on' : ''} onClick={() => setTab('media')}>
            Media
          </button>
          <button
            role="tab"
            aria-selected={tab === 'transitions'}
            className={tab === 'transitions' ? 'on' : ''}
            onClick={() => setTab('transitions')}
            data-testid="tab-transitions"
          >
            Transitions
          </button>
        </div>
        <div className="bin-actions" hidden={tab !== 'media'}>
          <button className="chip" onClick={() => inputRef.current?.click()} title="Import video or audio files">
            <Icon name="upload" size={14} /> Import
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
      {tab === 'transitions' ? (
        <div className="trans-lib">
          <p className="bin-note">
            Click to add at the nearest cut to the playhead. With a clip selected, it goes on that clip's nearest edge.
          </p>
          <ul className="trans-list">
            {TRANSITION_TYPES.map((type) => (
              <li key={type}>
                <button
                  className="trans-item"
                  disabled={!canAddTransition}
                  onClick={() => onAddTransition(type)}
                  data-testid={`lib-${type}`}
                >
                  <TransitionSwatch type={type} />
                  <span className="trans-item-text">
                    <span className="trans-item-name">{transitionName(type)}</span>
                    <span className="trans-item-hint">{TRANSITION_HINTS[type]}</span>
                  </span>
                  <Icon name="plus" size={14} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <>
      {importing > 0 && (
        <p className="bin-note">
          Loading {importing} file{importing > 1 ? 's' : ''}…
        </p>
      )}
      {media.length === 0 && importing === 0 && (
        <p className="bin-note">Import MP4, WebM or audio files. They're kept in this browser.</p>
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
        </>
      )}
    </section>
  );
}
