import { useEffect, useRef } from 'react';
import type { KnobMode } from '../smartknob/modes.ts';
import { timecode } from './format.ts';
import { Icon } from './icons.tsx';
import type { KnobView } from './useSmartKnob.ts';

const MODES: { id: KnobMode; label: string; hint: string }[] = [
  { id: 'scroll', label: 'Scroll', hint: 'Scrub the timeline; clicks into place on cuts' },
  { id: 'frames', label: 'Frames', hint: 'One detent per frame, sized to the zoom' },
  { id: 'speed', label: 'Speed', hint: 'Shuttle forward or back; let go to stop' },
];

const LEDS = 8;

/** A demo-friendly SmartKnob panel: connection, a live dial with the LED ring, and the modes. */
export function KnobPanel({ knob, frame, fps }: { knob: KnobView; frame: number; fps: number }) {
  const pointer = useRef<SVGGElement>(null);
  const connected = knob.status === 'connected';

  // Turn the dial with the real knob, outside React renders.
  useEffect(() => {
    if (!connected) return;
    let raf = 0;
    const tick = () => {
      const r = knob.reading.current;
      if (r && pointer.current) {
        const deg = ((r.position + r.sub) * r.width * 180) / Math.PI;
        pointer.current.setAttribute('transform', `rotate(${deg % 360} 50 50)`);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [connected, knob.reading]);

  const readout = !connected
    ? '—'
    : knob.mode === 'speed'
      ? knob.speed === 0
        ? 'Stopped'
        : `${knob.speed > 0 ? '▶' : '◀'} ${Math.abs(knob.speed)}×`
      : timecode(frame, fps);

  return (
    <section className={`knob-panel panel mode-${knob.mode}${connected ? ' connected' : ''}`} aria-label="SmartKnob">
      <header className="panel-head">
        <h2>SmartKnob</h2>
        <span className={`knob-status s-${knob.status}`} data-testid="knob-panel-status">
          {knob.status === 'connected'
            ? 'Connected'
            : knob.status === 'connecting'
              ? 'Connecting…'
              : knob.status === 'unavailable'
                ? 'Not supported here'
                : 'Not connected'}
        </span>
      </header>
      <div className="knob-body">
        <svg className="knob-dial" viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="46" className="dial-ring" />
          {Array.from({ length: LEDS }, (_, i) => {
            const a = (i / LEDS) * Math.PI * 2;
            return <circle key={i} cx={50 + Math.sin(a) * 40} cy={50 - Math.cos(a) * 40} r="3.4" className="dial-led" />;
          })}
          <circle cx="50" cy="50" r="30" className="dial-cap" />
          <g ref={pointer}>
            <line x1="50" y1="50" x2="50" y2="25" className="dial-pointer" />
          </g>
        </svg>
        <div className="knob-info">
          <div className="knob-readout" data-testid="knob-readout">
            {readout}
          </div>
          <ul className="knob-modes">
            {MODES.map((m) => (
              <li key={m.id}>
                <button
                  className={`knob-mode-btn mode-${m.id}${knob.mode === m.id && connected ? ' active' : ''}`}
                  disabled={!connected}
                  onClick={() => knob.selectMode(m.id)}
                  title={m.hint}
                  data-testid={`knob-mode-${m.id}`}
                >
                  <span className="knob-led" aria-hidden="true" />
                  <span className="knob-mode-label">{m.label}</span>
                  <span className="knob-mode-hint">{m.hint}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <footer className="knob-foot">
        {knob.status === 'unavailable' ? (
          <span className="knob-hint">Needs Chrome or Edge on a computer, with the editor open in its own tab.</span>
        ) : connected ? (
          <>
            <span className="knob-hint">Press the knob to change mode.</span>
            <button className="chip" onClick={knob.disconnect}>
              Disconnect
            </button>
          </>
        ) : (
          <button
            className="btn primary knob-connect-big"
            onClick={() => void knob.connect()}
            disabled={knob.status === 'connecting'}
            data-testid="knob-panel-connect"
          >
            <Icon name="knob" size={15} /> {knob.status === 'connecting' ? 'Connecting…' : 'Connect SmartKnob'}
          </button>
        )}
      </footer>
    </section>
  );
}
