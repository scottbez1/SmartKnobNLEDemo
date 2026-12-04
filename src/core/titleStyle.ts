// Title looks: defaults, fonts and presets.

import type { Clip, TextClip, TitleFont, TitleStyle } from './types.ts';

/** The look of a new title (and of titles saved before styles existed). */
export const DEFAULT_TITLE_STYLE: TitleStyle = {
  font: 'sans',
  size: 8.5,
  bold: true,
  italic: false,
  align: 'center',
  anchorX: 'center',
  anchorY: 'bottom',
  color: '#ffffff',
  tracking: 0,
  outline: false,
  outlineColor: '#000000',
  outlineWidth: 8,
  shadow: true,
  shadowColor: '#000000',
  shadowOpacity: 60,
  shadowBlur: 25,
  shadowDistance: 5,
  background: 'none',
  backgroundColor: '#000000',
  backgroundOpacity: 60,
};

export interface FontDef {
  id: TitleFont;
  label: string;
  /** CSS font family list. The first entry is a web font loaded in index.html. */
  family: string;
  /** Whether the font has a real bold (otherwise bold looks the same). */
  hasBold: boolean;
}

export const TITLE_FONTS: FontDef[] = [
  { id: 'sans', label: 'Sans', family: '"Inter Tight", system-ui, sans-serif', hasBold: true },
  { id: 'serif', label: 'Serif', family: '"Playfair Display", Georgia, serif', hasBold: true },
  { id: 'condensed', label: 'Condensed', family: 'Oswald, "Arial Narrow", sans-serif', hasBold: true },
  { id: 'display', label: 'Display', family: '"Bebas Neue", Impact, sans-serif', hasBold: false },
  { id: 'script', label: 'Handwritten', family: 'Caveat, "Comic Sans MS", cursive', hasBold: true },
  { id: 'mono', label: 'Mono', family: '"JetBrains Mono", ui-monospace, monospace', hasBold: true },
];

export const FONT_BY_ID = Object.fromEntries(TITLE_FONTS.map((f) => [f.id, f])) as Record<TitleFont, FontDef>;

/** Slider limits for the numeric style fields. */
export const TITLE_RANGES = {
  size: { min: 2, max: 30, step: 0.5, unit: '%' },
  tracking: { min: -10, max: 60, step: 1, unit: '%' },
  outlineWidth: { min: 1, max: 30, step: 1, unit: '%' },
  shadowOpacity: { min: 0, max: 100, step: 1, unit: '%' },
  shadowBlur: { min: 0, max: 100, step: 1, unit: '%' },
  shadowDistance: { min: 0, max: 40, step: 1, unit: '%' },
  backgroundOpacity: { min: 0, max: 100, step: 1, unit: '%' },
} satisfies Partial<Record<keyof TitleStyle, { min: number; max: number; step: number; unit: string }>>;

export type TitleRangeKey = keyof typeof TITLE_RANGES;

export function titleStyle(c: TextClip): TitleStyle {
  return { ...DEFAULT_TITLE_STYLE, ...c.style };
}

/** Change some style fields; fields equal to the default are dropped. */
export function withTitleStyle(c: Clip, patch: Partial<TitleStyle>): Clip {
  if (c.kind !== 'text') return c;
  const merged: Partial<TitleStyle> = { ...c.style, ...patch };
  const style: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(merged) as [keyof TitleStyle, unknown][]) {
    if (v !== undefined && v !== DEFAULT_TITLE_STYLE[k]) style[k] = v;
  }
  return { ...c, style: Object.keys(style).length ? (style as Partial<TitleStyle>) : undefined };
}

export interface TitlePreset {
  id: string;
  label: string;
  style: Partial<TitleStyle>;
}

/** One-click looks. Each replaces the whole style. */
export const TITLE_PRESETS: TitlePreset[] = [
  { id: 'classic', label: 'Classic', style: {} },
  {
    id: 'lower-third',
    label: 'Lower third',
    style: { size: 6, anchorX: 'left', align: 'left', shadow: false, background: 'box', backgroundOpacity: 65 },
  },
  {
    id: 'subtitle',
    label: 'Subtitle',
    style: { size: 5.5, bold: false, shadow: false, background: 'lines', backgroundOpacity: 55 },
  },
  {
    id: 'headline',
    label: 'Headline',
    style: { font: 'serif', size: 13, anchorY: 'middle', shadowBlur: 40, shadowOpacity: 70 },
  },
  {
    id: 'impact',
    label: 'Impact',
    style: { font: 'display', size: 18, anchorY: 'middle', tracking: 4, outline: true, outlineWidth: 10, shadow: false },
  },
  {
    id: 'note',
    label: 'Handwritten',
    style: { font: 'script', size: 11, anchorX: 'right', align: 'right', anchorY: 'top', color: '#ffe37a', shadowBlur: 15 },
  },
];

/** The CSS font shorthand for a style at a pixel size. */
export function titleFontCss(s: TitleStyle, px: number): string {
  return `${s.italic ? 'italic ' : ''}${s.bold ? 700 : 400} ${px}px ${FONT_BY_ID[s.font]?.family ?? FONT_BY_ID.sans.family}`;
}
