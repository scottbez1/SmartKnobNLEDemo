import { useEffect, useRef } from 'react';
import type { Player, PlayerState } from '../engine/player.ts';
import { timecode } from './format.ts';
import { Icon } from './icons.tsx';
import { FocusBox } from './FocusBox.tsx';
import type { FrameRect } from '../core/types.ts';

interface Props {
  player: Player;
  state: PlayerState;
  fps: number;
  totalFrames: number;
  width: number;
  height: number;
  title: string;
  /** Name of the clip under the playhead on the top-most visible video track. */
  clipName: string | null;
  onSettings(): void;
  /** A selected focus clip: show its area as a box to drag (while paused). */
  focusEdit?: { region: FrameRect; lockAspect: boolean; onChange(region: FrameRect, commit: boolean): void };
}

export function Viewer({ player, state, fps, totalFrames, width, height, title, clipName, onSettings, focusEdit }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    player.attachCanvas(canvasRef.current);
    return () => player.attachCanvas(null);
  }, [player]);

  const frame = Math.round(state.frame);
  const shuttle = state.playing && state.speed !== 1;

  return (
    <section className="viewer panel" aria-label="Viewer">
      <header className="panel-head viewer-head">
        <span className="viewer-title">{title}</span>
        <span className="viewer-clip">{clipName ?? ''}</span>
        <button
          className="chip"
          onClick={onSettings}
          title="Project settings: timeline size and frame rate"
          data-testid="settings-open"
        >
          {width}×{height} · {fps} fps
        </button>
      </header>
      <div className="viewer-stage">
        <div
          className="viewer-screen"
          style={{
            aspectRatio: `${width} / ${height}`,
            width: `min(100%, calc(var(--viewer-max-h) * ${width / height}))`,
          }}
        >
          <canvas ref={canvasRef} width={width} height={height} data-testid="preview" />
          {focusEdit && !state.playing && (
            <FocusBox region={focusEdit.region} lockAspect={focusEdit.lockAspect} onChange={focusEdit.onChange} />
          )}
          {shuttle && (
            <span className="viewer-speed">
              {state.speed > 0 ? '▶' : '◀'} {Math.abs(state.speed)}×
            </span>
          )}
        </div>
        <Meters player={player} />
      </div>
      <div className="transport">
        <span className="tc tc-now" data-testid="timecode">
          {timecode(frame, fps)}
        </span>
        <div className="transport-buttons">
          <button className="icon-btn jog" title="Go to start (Home)" onClick={() => player.seek(0)}>
            <Icon name="toStart" />
          </button>
          <button className="icon-btn jog" title="Play reverse, faster each press (J)" onClick={() => player.jog(-1)}>
            <Icon name="rewind" />
          </button>
          <RepeatButton title="Previous frame (←)" onStep={() => player.step(-1)} testId="frame-back">
            <Icon name="frameBack" />
          </RepeatButton>
          <button
            className="icon-btn play"
            title={state.playing ? 'Stop (K or Space)' : 'Play (L or Space)'}
            onClick={() => player.toggle()}
            data-testid="play"
          >
            <Icon name={state.playing ? 'pause' : 'play'} size={20} />
          </button>
          <RepeatButton title="Next frame (→)" onStep={() => player.step(1)} testId="frame-fwd">
            <Icon name="frameFwd" />
          </RepeatButton>
          <button className="icon-btn jog" title="Play forward, faster each press (L)" onClick={() => player.jog(1)}>
            <Icon name="fastFwd" />
          </button>
          <button className="icon-btn jog" title="Go to end (End)" onClick={() => player.seek(totalFrames - 1)}>
            <Icon name="toEnd" />
          </button>
        </div>
        <span className="tc tc-total" title="Timeline duration">
          {timecode(totalFrames, fps)}
        </span>
      </div>
    </section>
  );
}

/** Steps once on press, then repeats while held (like holding an arrow key). */
function RepeatButton(props: { title: string; onStep(): void; testId: string; children: React.ReactNode }) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => stop, []);
  const start = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    stop();
    props.onStep();
    const repeat = (delay: number) => {
      timer.current = setTimeout(() => {
        props.onStep();
        repeat(60);
      }, delay);
    };
    repeat(400);
  };
  return (
    <button
      className="icon-btn"
      title={props.title}
      data-testid={props.testId}
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), props.onStep())}
    >
      {props.children}
    </button>
  );
}

/** Stereo peak meters with a short hold, in dBFS. */
function Meters({ player }: { player: Player }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const level = [0, 0];
    const tick = () => {
      const [l, r] = player.levels();
      [l, r].forEach((v, i) => {
        // Fast attack, slow release.
        level[i] = v > level[i] ? v : level[i] * 0.9;
        const db = 20 * Math.log10(Math.max(level[i], 1e-5));
        const pct = Math.max(0, Math.min(1, (db + 60) / 60));
        ref.current?.children[i]?.firstElementChild?.setAttribute('style', `transform: scaleY(${pct})`);
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [player]);
  return (
    <div className="meters" ref={ref} aria-hidden="true" title="Audio level">
      <span className="meter">
        <span className="meter-fill" />
      </span>
      <span className="meter">
        <span className="meter-fill" />
      </span>
    </div>
  );
}
