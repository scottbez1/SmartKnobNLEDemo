# SmartKnob NLE

A browser-based video editor (non-linear editor) that you can drive with a
[SmartKnob](https://github.com/scottbez1/smartknob) over Web Serial. See
[`docs/SPEC.md`](docs/SPEC.md) for the agreed scope.

## Features

- Any number of video and audio tracks, with mute, solo and hide
- Move (including across tracks), trim, razor split, delete, copy/paste, snapping, undo/redo
- Cross dissolve and dip to black/white transitions
- Real-time canvas preview with mixed audio
- Frame-accurate export to MP4 or WebM, with audio (WebCodecs)
- Autosave of the timeline and imported media in the browser
- SmartKnob with the three demo modes: press the knob to cycle **Scroll** (red), **Frames** (green) and **Speed** (blue)
- A built-in 1080p 24 fps demo project with clips from Big Buck Bunny
- Project settings for timeline size and frame rate (24, 25, 30, 50, 60 fps)

## Running it

```sh
npm ci            # install scripts are disabled in .npmrc
npm run dev       # http://localhost:5173
npm test          # unit tests (Node) + end-to-end tests (Playwright)
npm run build     # production build in dist/
```

The SmartKnob needs Chrome or Edge on a computer, with the page open in its
own tab (Web Serial doesn't work inside embedded viewers). Export needs
WebCodecs (recent Chrome, Edge or Safari).

`npm run build:artifact` packs the build into a single HTML page
(`artifact/smartknob-nle.html`) for sharing.

## Layout

| Path | What's there |
|---|---|
| `src/core/` | Timeline model, editing operations, undo history, compositing rules (pure, unit-tested) |
| `src/engine/` | Preview player, frame renderer, audio scheduling, export |
| `src/media/` | File decoding (Mediabunny) and generated demo media |
| `src/smartknob/` | Wire framing, protocol client, mode logic, Web Serial transport |
| `src/app/` | React UI |
| `public/demo/` | Big Buck Bunny demo clips (© Blender Foundation, CC BY 3.0; see CREDITS.txt) |
| `proto/` | `smartknob.proto`, vendored from the SmartKnob repo (`npm run proto` regenerates `src/smartknob/proto/`) |
| `tests/unit/` | Node test runner tests |
| `tests/e2e/` | Playwright tests, including a simulated SmartKnob behind a mocked serial port |

## Contributing

See [`CLAUDE.md`](CLAUDE.md) for the dependency rules (every new package needs
approval and a security review) and the commit message format.
