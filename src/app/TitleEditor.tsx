import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  DEFAULT_TITLE_STYLE,
  FONT_BY_ID,
  TITLE_FONTS,
  TITLE_PRESETS,
  TITLE_RANGES,
  titleStyle,
  withTitleStyle,
  type TitlePreset,
  type TitleRangeKey,
} from '../core/titleStyle.ts';
import type { Clip, HAlign, TextClip, TitleFont, TitleStyle, VAlign } from '../core/types.ts';

interface Props {
  clip: TextClip;
  onPreview(update: (c: Clip) => Clip, clipId: string): void;
  onCommit(update: (c: Clip) => Clip, clipId: string): void;
}

const SWATCHES = ['#ffffff', '#000000', '#ffe37a', '#ff6b5e', '#5ec8ff', '#7be495'];
const H_ALIGNS: HAlign[] = ['left', 'center', 'right'];
const V_ALIGNS: VAlign[] = ['top', 'middle', 'bottom'];

/** The Inspector sections for a title clip: text, presets, and its look. */
export function TitleEditor({ clip, onPreview, onCommit }: Props) {
  const s = titleStyle(clip);
  const preview = (patch: Partial<TitleStyle>) => onPreview((c) => withTitleStyle(c, patch), clip.id);
  const commit = (patch: Partial<TitleStyle>) => onCommit((c) => withTitleStyle(c, patch), clip.id);
  const applyPreset = (p: TitlePreset) =>
    onCommit((c) => (c.kind === 'text' ? withTitleStyle({ ...c, style: undefined }, p.style) : c), clip.id);
  const slider = (key: TitleRangeKey, label: string, name = label) => (
    <StyleSlider key={key} id={key} label={label} name={name} value={s[key]} onPreview={(v) => preview({ [key]: v })} onCommit={(v) => commit({ [key]: v })} />
  );

  return (
    <>
      <Section title="Title">
        <label className="field">
          <span>Text</span>
          <textarea
            id="clip-text"
            key={clip.id}
            className="title-text"
            rows={Math.min(5, Math.max(2, clip.text.split('\n').length))}
            defaultValue={clip.text}
            onChange={(e) => {
              const text = e.target.value;
              onPreview((c) => (c.kind === 'text' ? { ...c, text } : c), clip.id);
            }}
            onBlur={(e) => {
              const text = e.target.value;
              onCommit((c) => (c.kind === 'text' && c.text !== text ? { ...c, text } : c), clip.id);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) (e.target as HTMLElement).blur();
            }}
            placeholder="Type a title. Enter for a new line."
          />
        </label>
        <div className="title-presets" role="group" aria-label="Title presets">
          {TITLE_PRESETS.map((p) => (
            <button
              key={p.id}
              className={`title-preset${sameStyle(clip.style ?? {}, normalized(p.style)) ? ' on' : ''}`}
              onClick={() => applyPreset(p)}
              title={`${p.label} look`}
              data-testid={`title-preset-${p.id}`}
            >
              <PresetSwatch style={{ ...DEFAULT_TITLE_STYLE, ...p.style }} />
              <span>{p.label}</span>
            </button>
          ))}
        </div>
      </Section>

      <Section title="Text">
        <div className="title-row">
          <label className="title-label" htmlFor="title-font">
            Font
          </label>
          <select
            id="title-font"
            className="title-select"
            value={s.font}
            onChange={(e) => commit({ font: e.target.value as TitleFont })}
            style={{ fontFamily: FONT_BY_ID[s.font].family }}
            data-testid="title-font"
          >
            {TITLE_FONTS.map((f) => (
              <option key={f.id} value={f.id} style={{ fontFamily: f.family }}>
                {f.label}
              </option>
            ))}
          </select>
          <button
            className={`style-toggle${s.bold ? ' on' : ''}`}
            aria-pressed={s.bold}
            onClick={() => commit({ bold: !s.bold })}
            title={FONT_BY_ID[s.font].hasBold ? 'Bold' : 'Bold (this font has one weight)'}
            data-testid="title-bold"
          >
            <b>B</b>
          </button>
          <button
            className={`style-toggle${s.italic ? ' on' : ''}`}
            aria-pressed={s.italic}
            onClick={() => commit({ italic: !s.italic })}
            title="Italic"
            data-testid="title-italic"
          >
            <i>I</i>
          </button>
        </div>
        {slider('size', 'Size', 'Text size')}
        <div className="title-row">
          <span className="title-label">Color</span>
          <ColorField label="Text color" value={s.color} onPreview={(color) => preview({ color })} onCommit={(color) => commit({ color })} testId="title-color" />
          <div className="title-swatches">
            {SWATCHES.map((c) => (
              <button
                key={c}
                className={`title-swatch${s.color === c ? ' on' : ''}`}
                style={{ background: c }}
                onClick={() => commit({ color: c })}
                title={c}
                aria-label={`Text color ${c}`}
              />
            ))}
          </div>
        </div>
        {slider('tracking', 'Spacing', 'Letter spacing')}
        <div className="title-row title-place">
          <span className="title-label">Position</span>
          <div className="title-grid" role="radiogroup" aria-label="Position in frame">
            {V_ALIGNS.map((y) =>
              H_ALIGNS.map((x) => {
                const on = s.anchorX === x && s.anchorY === y;
                return (
                  <button
                    key={`${y}-${x}`}
                    role="radio"
                    aria-checked={on}
                    className={on ? 'on' : ''}
                    // Lines follow the side the block sits on.
                    onClick={() => commit({ anchorX: x, anchorY: y, align: x })}
                    title={`${y === 'middle' && x === 'center' ? 'Center' : `${cap(y)} ${x}`}`}
                    data-testid={`title-pos-${y}-${x}`}
                  >
                    <span />
                  </button>
                );
              }),
            )}
          </div>
          <div className="title-align" role="radiogroup" aria-label="Line alignment">
            {H_ALIGNS.map((a) => (
              <button
                key={a}
                role="radio"
                aria-checked={s.align === a}
                className={`style-toggle${s.align === a ? ' on' : ''}`}
                onClick={() => commit({ align: a })}
                title={`Align lines ${a}`}
                data-testid={`title-align-${a}`}
              >
                <AlignIcon align={a} />
              </button>
            ))}
          </div>
        </div>
        <p className="attrs-note">Fine-tune or animate the position with Transform below.</p>
      </Section>

      <Section title="Outline & shadow">
        <Toggle label="Outline" on={s.outline} onChange={(outline) => commit({ outline })} testId="title-outline">
          <ColorField label="Outline color" value={s.outlineColor} onPreview={(outlineColor) => preview({ outlineColor })} onCommit={(outlineColor) => commit({ outlineColor })} />
        </Toggle>
        {s.outline && slider('outlineWidth', 'Thickness', 'Outline thickness')}
        <Toggle label="Shadow" on={s.shadow} onChange={(shadow) => commit({ shadow })} testId="title-shadow">
          <ColorField label="Shadow color" value={s.shadowColor} onPreview={(shadowColor) => preview({ shadowColor })} onCommit={(shadowColor) => commit({ shadowColor })} />
        </Toggle>
        {s.shadow && (
          <>
            {slider('shadowOpacity', 'Opacity', 'Shadow opacity')}
            {slider('shadowBlur', 'Softness', 'Shadow softness')}
            {slider('shadowDistance', 'Distance', 'Shadow distance')}
          </>
        )}
      </Section>

      <Section title="Background">
        <div className="title-row">
          <div className="title-seg" role="radiogroup" aria-label="Background">
            {(
              [
                ['none', 'None'],
                ['box', 'Box'],
                ['lines', 'Per line'],
              ] as const
            ).map(([v, label]) => (
              <button
                key={v}
                role="radio"
                aria-checked={s.background === v}
                className={`style-toggle${s.background === v ? ' on' : ''}`}
                onClick={() => commit({ background: v })}
                data-testid={`title-bg-${v}`}
              >
                {label}
              </button>
            ))}
          </div>
          {s.background !== 'none' && (
            <ColorField
              label="Background color"
              value={s.backgroundColor}
              onPreview={(backgroundColor) => preview({ backgroundColor })}
              onCommit={(backgroundColor) => commit({ backgroundColor })}
            />
          )}
        </div>
        {s.background !== 'none' && slider('backgroundOpacity', 'Opacity', 'Background opacity')}
      </Section>
    </>
  );
}

/** A preset's style as it is stored (defaults left out), for spotting the active one. */
function normalized(style: Partial<TitleStyle>): Partial<TitleStyle> {
  const out: Partial<TitleStyle> = {};
  for (const [k, v] of Object.entries(style) as [keyof TitleStyle, never][]) if (v !== DEFAULT_TITLE_STYLE[k]) out[k] = v;
  return out;
}

function sameStyle(a: Partial<TitleStyle>, b: Partial<TitleStyle>): boolean {
  const ka = Object.keys(a) as (keyof TitleStyle)[];
  return ka.length === Object.keys(b).length && ka.every((k) => a[k] === b[k]);
}

function cap(s: string): string {
  return s[0].toUpperCase() + s.slice(1);
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="insp-section" open>
      <summary>{title}</summary>
      <div className="insp-section-body">{children}</div>
    </details>
  );
}

function Toggle(props: { label: string; on: boolean; onChange(on: boolean): void; testId: string; children?: ReactNode }) {
  return (
    <div className="title-row">
      <label className="title-check">
        <input type="checkbox" checked={props.on} onChange={(e) => props.onChange(e.target.checked)} data-testid={props.testId} />
        {props.label}
      </label>
      {props.on && props.children}
    </div>
  );
}

/**
 * A color picker that previews while the picker is open and makes one undo
 * step when it closes (the native `change` event).
 */
function ColorField(props: { label: string; value: string; onPreview(v: string): void; onCommit(v: string): void; testId?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const commit = useRef(props.onCommit);
  commit.current = props.onCommit;
  useEffect(() => {
    const el = ref.current!;
    const onChange = () => commit.current(el.value);
    el.addEventListener('change', onChange);
    return () => el.removeEventListener('change', onChange);
  }, []);
  return (
    <input
      ref={ref}
      type="color"
      className="title-color"
      aria-label={props.label}
      title={props.label}
      value={props.value}
      onInput={(e) => props.onPreview((e.target as HTMLInputElement).value)}
      onChange={() => {}}
      data-testid={props.testId}
    />
  );
}

function StyleSlider(props: { id: TitleRangeKey; label: string; /** Full name for screen readers. */ name: string; value: number; onPreview(v: number): void; onCommit(v: number): void }) {
  const r = TITLE_RANGES[props.id];
  const [dragging, setDragging] = useState<number | null>(null);
  const shown = dragging ?? props.value;
  const commit = (v: number) => {
    setDragging(null);
    props.onCommit(Math.max(r.min, Math.min(r.max, v)));
  };
  const def = DEFAULT_TITLE_STYLE[props.id];
  const id = `title-${props.id}`;
  return (
    <div className="attr-row">
      <label htmlFor={id}>{props.label}</label>
      <input
        id={id}
        aria-label={props.name}
        type="range"
        min={r.min}
        max={r.max}
        step={r.step}
        value={shown}
        onChange={(e) => {
          const v = Number(e.target.value);
          setDragging(v);
          props.onPreview(v);
        }}
        // Only when the slider moved (key-ups like releasing Ctrl+Z must not record a step).
        onPointerUp={() => dragging !== null && commit(dragging)}
        onKeyUp={() => dragging !== null && commit(dragging)}
        onBlur={() => dragging !== null && commit(dragging)}
        data-testid={id}
      />
      <span className="attr-num">
        <input
          type="number"
          aria-label={`${props.name} (${r.unit})`}
          min={r.min}
          max={r.max}
          step={r.step}
          value={Math.round(shown * 10) / 10}
          onChange={(e) => {
            if (e.target.value === '') return;
            const v = Math.max(r.min, Math.min(r.max, Number(e.target.value)));
            setDragging(v);
            props.onPreview(v);
          }}
          onBlur={() => dragging !== null && commit(dragging)}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />
        <span className="attr-unit">{r.unit}</span>
      </span>
      <button className="flag" title={`Reset to ${def}${r.unit}`} disabled={props.value === def} onClick={() => props.onCommit(def)}>
        ↺
      </button>
    </div>
  );
}

/** A tiny frame showing what a preset looks like. */
function PresetSwatch({ style: s }: { style: TitleStyle }) {
  const justify = { left: 'flex-start', center: 'center', right: 'flex-end' } as const;
  const alignY = { top: 'flex-start', middle: 'center', bottom: 'flex-end' } as const;
  const bg = s.background === 'none' ? undefined : hexA(s.backgroundColor, s.backgroundOpacity);
  return (
    <span className="preset-frame" style={{ justifyContent: justify[s.anchorX], alignItems: alignY[s.anchorY] }} aria-hidden="true">
      <span
        style={{
          fontFamily: FONT_BY_ID[s.font].family,
          fontWeight: s.bold ? 700 : 400,
          fontStyle: s.italic ? 'italic' : 'normal',
          fontSize: Math.max(9, Math.min(17, s.size * 1.1)),
          letterSpacing: `${s.tracking / 100}em`,
          color: s.color,
          background: bg,
          padding: bg ? '0 3px' : undefined,
          borderRadius: 2,
          WebkitTextStroke: s.outline ? `${Math.max(0.6, s.outlineWidth / 12)}px ${s.outlineColor}` : undefined,
          paintOrder: 'stroke fill',
          textShadow: s.shadow ? `1px 1px ${s.shadowBlur / 25}px ${hexA(s.shadowColor, s.shadowOpacity)}` : undefined,
        }}
      >
        Aa
      </span>
    </span>
  );
}

function hexA(hex: string, pct: number): string {
  return `${hex}${Math.round((pct / 100) * 255)
    .toString(16)
    .padStart(2, '0')}`;
}

function AlignIcon({ align }: { align: HAlign }) {
  const x = (w: number) => (align === 'left' ? 2 : align === 'right' ? 14 - w : (16 - w) / 2);
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
      {[12, 8, 10].map((w, i) => (
        <rect key={i} x={x(w)} y={3 + i * 4} width={w} height={1.8} rx={0.9} fill="currentColor" />
      ))}
    </svg>
  );
}
