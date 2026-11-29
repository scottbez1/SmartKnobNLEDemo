import { useEffect, useRef } from 'react';
import type { Player, PlayerState } from '../engine/player.ts';
import { timecode } from './format.ts';
import { Icon } from './icons.tsx';

interface Props {
  player: Player;
  state: PlayerState;
  fps: number;
  totalFrames: number;
  width: number;
  height: number;
}

export function Viewer({ player, state, fps, totalFrames, width, height }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    player.attachCanvas(canvasRef.current);
    return () => player.attachCanvas(null);
  }, [player]);

  const frame = Math.round(state.frame);
  const shuttle = state.playing && state.speed !== 1;

  return (
    <section className="viewer" aria-label="Preview">
      <div
        className="viewer-screen"
        style={{ aspectRatio: `${width} / ${height}`, width: `min(100%, calc(var(--viewer-max-h) * ${width / height}))` }}
      >
        <canvas ref={canvasRef} width={width} height={height} data-testid="preview" />
        {shuttle && <span className="viewer-speed">{state.speed > 0 ? '▶' : '◀'} {Math.abs(state.speed)}×</span>}
      </div>
      <div className="transport">
        <span className="tc tc-now" data-testid="timecode">
          {timecode(frame, fps)}
        </span>
        <div className="transport-buttons">
          <button className="icon-btn" title="Go to start (Home)" onClick={() => player.seek(0)}>
            <Icon name="toStart" />
          </button>
          <button className="icon-btn" title="Previous frame (←)" onClick={() => player.seek(frame - 1)}>
            <Icon name="stepBack" />
          </button>
          <button
            className="icon-btn play"
            title={state.playing ? 'Pause (Space)' : 'Play (Space)'}
            onClick={() => player.toggle()}
            data-testid="play"
          >
            <Icon name={state.playing ? 'pause' : 'play'} size={22} />
          </button>
          <button className="icon-btn" title="Next frame (→)" onClick={() => player.seek(frame + 1)}>
            <Icon name="stepFwd" />
          </button>
          <button className="icon-btn" title="Go to end (End)" onClick={() => player.seek(totalFrames - 1)}>
            <Icon name="toEnd" />
          </button>
        </div>
        <span className="tc tc-total">{timecode(totalFrames, fps)}</span>
      </div>
    </section>
  );
}
