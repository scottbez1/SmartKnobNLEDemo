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
  /** Remove media from the project, with every clip that plays it. */
  onRemove(m: MediaInfo): void;
  /** A card started (media) or stopped (null) being dragged. */
  onDragMedia(m: MediaInfo | null): void;
  /** How many timeline clips play each media item. */
  clipCounts: Map<string, number>;
  /** Add a transition at the nearest cut (or the selected clip's nearest edge). */
  onAddTransition(type: TransitionType): void;
  canAddTransition: boolean;
}

const TRANSITION_HINTS: Record<TransitionType, string> = {
  dissolve: 'Blend one shot into the next. At a clip start or end, fades in or out.',
  dipBlack: 'Fade to black, then up into the next shot.',
  dipWhite: 'Flash to white, then into the next shot.',
};

export function MediaBin(props: Props) {
  const { media, fps, importing, onImport, onAdd, onRemove, onDragMedia, clipCounts, onAddTransition, canAddTransition } =
    props;
  const inputRef = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<'media' | 'transitions'>('media');
  // Media whose removal (with its clips) is waiting for a yes.
  const [confirming, setConfirming] = useState<string | null>(null);
  const requestRemove = (m: MediaInfo) => {
    if (clipCounts.get(m.id)) setConfirming(m.id);
    else onRemove(m);
  };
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
          const uses = clipCounts.get(m.id) ?? 0;
          return (
            <li key={m.id} className="bin-item">
              <button
                className="bin-card"
                onClick={() => onAdd(m)}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = 'copy';
                  e.dataTransfer.setData('text/plain', m.name);
                  onDragMedia(m);
                }}
                onDragEnd={() => onDragMedia(null)}
                onKeyDown={(e) => {
                  if (e.key !== 'Delete' && e.key !== 'Backspace') return;
                  // Keep the timeline's Delete shortcut from also firing.
                  e.preventDefault();
                  e.stopPropagation();
                  requestRemove(m);
                }}
                title={`Add ${m.name} at the playhead, or drag it onto the timeline`}
              >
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
              <button
                className="bin-remove"
                onClick={() => requestRemove(m)}
                title={`Remove ${m.name} from the project`}
                aria-label={`Remove ${m.name}`}
                data-testid="bin-remove"
              >
                <Icon name="close" size={12} />
              </button>
              {confirming === m.id && (
                <div className="bin-confirm" role="group" aria-label={`Remove ${m.name}?`}>
                  <span>
                    Also removes {uses} clip{uses === 1 ? '' : 's'}
                  </span>
                  <div>
                    <button
                      className="chip danger"
                      autoFocus
                      onClick={() => {
                        setConfirming(null);
                        onRemove(m);
                      }}
                      data-testid="bin-remove-confirm"
                    >
                      Remove
                    </button>
                    <button className="chip" onClick={() => setConfirming(null)}>
                      Cancel
                    </button>
                  </div>
                </div>
              )}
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
