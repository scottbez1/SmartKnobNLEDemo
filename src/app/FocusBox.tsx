// The on-viewer box for choosing a focus clip's area.

import { useRef, type PointerEvent as RPointerEvent } from 'react';
import { MIN_REGION, clampRect, zoomFor } from '../core/focus.ts';
import type { FrameRect } from '../core/types.ts';

type Corner = 'tl' | 'tr' | 'bl' | 'br';

interface Props {
  region: FrameRect;
  /** Zooms keep the frame's shape (that's what fills the screen); spotlights are free. */
  lockAspect: boolean;
  /** Live while dragging; `commit` on release. */
  onChange(region: FrameRect, commit: boolean): void;
}

const MIN_SPOT = 0.03;

export function FocusBox({ region, lockAspect, onChange }: Props) {
  const layer = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; what: 'move' | Corner; x0: number; y0: number; start: FrameRect; last: FrameRect } | null>(null);

  const onDown = (e: RPointerEvent<HTMLElement>, what: 'move' | Corner) => {
    e.stopPropagation();
    e.preventDefault();
    layer.current!.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, what, x0: e.clientX, y0: e.clientY, start: region, last: region };
  };

  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const box = layer.current!.getBoundingClientRect();
    const dx = (e.clientX - d.x0) / box.width;
    const dy = (e.clientY - d.y0) / box.height;
    const s = d.start;
    let next: FrameRect;
    if (d.what === 'move') {
      next = clampRect({ ...s, x: s.x + dx, y: s.y + dy }, 0);
    } else {
      // Resize from the dragged corner; the opposite corner stays put.
      const right = d.what === 'tr' || d.what === 'br';
      const down = d.what === 'bl' || d.what === 'br';
      const ax = right ? s.x : s.x + s.w;
      const ay = down ? s.y : s.y + s.h;
      const px = Math.max(0, Math.min(1, (right ? s.x + s.w : s.x) + dx));
      const py = Math.max(0, Math.min(1, (down ? s.y + s.h : s.y) + dy));
      const min = lockAspect ? MIN_REGION : MIN_SPOT;
      let w = Math.max(min, Math.abs(px - ax));
      let h = Math.max(min, Math.abs(py - ay));
      // Room left between the fixed corner and the frame edge.
      const roomX = right ? 1 - ax : ax;
      const roomY = down ? 1 - ay : ay;
      if (lockAspect) w = h = Math.min(Math.max(w, h), roomX, roomY);
      else {
        w = Math.min(w, roomX);
        h = Math.min(h, roomY);
      }
      next = { x: right ? ax : ax - w, y: down ? ay : ay - h, w, h };
    }
    d.last = next;
    onChange(next, false);
  };

  const onUp = (e: RPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (d.last !== d.start) onChange(d.last, true);
  };

  const pct = (v: number) => `${v * 100}%`;
  return (
    <div
      ref={layer}
      className="focus-layer"
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      data-testid="focus-layer"
    >
      <div
        className="focus-box"
        style={{ left: pct(region.x), top: pct(region.y), width: pct(region.w), height: pct(region.h) }}
        onPointerDown={(e) => onDown(e, 'move')}
        data-testid="focus-box"
      >
        <span className="focus-tag">{lockAspect ? `${zoomFor(region).toFixed(1)}×` : 'Spotlight'}</span>
        {(['tl', 'tr', 'bl', 'br'] as const).map((c) => (
          <span key={c} className={`focus-handle ${c}`} onPointerDown={(e) => onDown(e, c)} data-testid={`focus-${c}`} />
        ))}
      </div>
    </div>
  );
}
