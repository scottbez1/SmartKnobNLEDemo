import { useEffect, useRef, useState } from 'react';
import { FRAME_RATES } from '../core/timeline.ts';
import type { Project } from '../core/types.ts';
import { Icon } from './icons.tsx';

const SIZES = [
  { label: '4K UHD', w: 3840, h: 2160 },
  { label: 'Full HD', w: 1920, h: 1080 },
  { label: 'HD', w: 1280, h: 720 },
  { label: 'Vertical', w: 1080, h: 1920 },
  { label: 'Square', w: 1080, h: 1080 },
];

interface Props {
  project: Project;
  onApply(width: number, height: number, fps: number): void;
  onClose(): void;
}

export function SettingsDialog({ project, onApply, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [size, setSize] = useState(`${project.width}x${project.height}`);
  const [fps, setFps] = useState(project.fps);
  useEffect(() => ref.current?.showModal(), []);

  const known = SIZES.some((s) => `${s.w}x${s.h}` === size);
  const close = () => {
    ref.current?.close();
    onClose();
  };
  const apply = () => {
    const [w, h] = size.split('x').map(Number);
    onApply(w, h, fps);
    close();
  };

  return (
    <dialog ref={ref} className="export" onCancel={(e) => (e.preventDefault(), close())} aria-label="Project settings">
      <header>
        <h2>Project settings</h2>
        <button className="icon-btn" onClick={close} title="Close">
          <Icon name="close" />
        </button>
      </header>
      <label className="field">
        <span>Timeline size</span>
        <select id="settings-size" value={size} onChange={(e) => setSize(e.target.value)}>
          {!known && <option value={size}>{size.replace('x', '×')}</option>}
          {SIZES.map((s) => (
            <option key={s.label} value={`${s.w}x${s.h}`}>
              {s.label} · {s.w}×{s.h}
            </option>
          ))}
        </select>
      </label>
      <fieldset className="export-formats">
        <legend>Frame rate</legend>
        {FRAME_RATES.map((r) => (
          <label key={r} className={fps === r ? 'on' : ''}>
            <input type="radio" name="fps" value={r} checked={fps === r} onChange={() => setFps(r)} />
            {r}
          </label>
        ))}
      </fieldset>
      <p className="export-note">
        Changing the frame rate keeps every clip at the same time; edits snap to the nearest new frame. Media is
        letterboxed to fit the timeline size. You can undo this.
      </p>
      <button className="btn primary" onClick={apply} data-testid="settings-apply">
        Apply
      </button>
    </dialog>
  );
}
