// Small inline icon set (24px grid, stroked).

const paths: Record<string, string> = {
  play: 'M8 5.5v13l10.5-6.5z',
  pause: 'M8 5h3v14H8zM13 5h3v14h-3z',
  stepBack: 'M7 6v12M18 6l-8 6 8 6z',
  stepFwd: 'M17 6v12M6 6l8 6-8 6z',
  toStart: 'M6 6v12M19 6l-9 6 9 6z',
  toEnd: 'M18 6v12M5 6l9 6-9 6z',
  undo: 'M9 7 4 12l5 5M4 12h10a5 5 0 0 1 0 10h-2',
  redo: 'm15 7 5 5-5 5M20 12H10a5 5 0 0 0 0 10h2',
  split: 'M12 3v18M7 8 4 12l3 4M17 8l3 4-3 4',
  trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
  copy: 'M9 9h10v11H9zM5 15V4h10',
  paste: 'M9 4h6v3H9zM7 5H5v15h14V5h-2',
  magnet: 'M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4z',
  text: 'M5 6V4h14v2M12 4v16M9 20h6',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  film: 'M4 4h16v16H4zM8 4v16M16 4v16M4 8h4M4 12h4M4 16h4M16 8h4M16 12h4M16 16h4',
  wave: 'M3 12h2M7 8v8M11 5v14M15 9v6M19 11v2',
  upload: 'M12 16V4M7 9l5-5 5 5M5 20h14',
  export: 'M12 4v12M7 11l5 5 5-5M5 20h14',
  knob: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  eyeOff: 'M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3.2 3.9M6.6 6.6C3.9 8.4 2 12 2 12s4 7 10 7c1.7 0 3.2-.5 4.5-1.2',
  close: 'M6 6l12 12M18 6 6 18',
  sparkle: 'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6',
  folder: 'M3 6h6l2 2h10v11H3z',
  focus: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M9 10h6v4H9z',
  curve: 'M3 18c3 0 4-12 8-12s4 8 7 8 3-4 3-4M3 21h18',
  sliders: 'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M8 10v4M16 16v4',
  transition: 'M4 5l8 7-8 7zM20 5l-8 7 8 7z',
  rewind: 'M11 6 4 12l7 6zM20 6l-7 6 7 6z',
  fastFwd: 'M13 6l7 6-7 6zM4 6l7 6-7 6z',
  frameBack: 'M8 6v12M18 7l-7 5 7 5z',
  frameFwd: 'M16 6v12M6 7l7 5-7 5z',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  pointer: 'M5 3l14 8-6 1.5L10 19z',
  blade: 'M4 20 15 9M14 4l6 6-5 5-6-6zM4 20l2-5 3 3z',
  gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM4 12h2M18 12h2M12 4v2M12 18v2M6.3 6.3l1.4 1.4M16.3 16.3l1.4 1.4M6.3 17.7l1.4-1.4M16.3 7.7l1.4-1.4',
};

export function Icon({ name, size = 18 }: { name: keyof typeof paths | string; size?: number }) {
  const filled = ['play', 'pause', 'rewind', 'fastFwd'].includes(name);
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill={filled ? 'currentColor' : 'none'}
      stroke={filled ? 'none' : 'currentColor'}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name] ?? ''} />
    </svg>
  );
}
