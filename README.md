# SmartKnob NLE

A browser-based video editor (non-linear editor) that you can drive with a
[SmartKnob](https://github.com/scottbez1/smartknob) over Web Serial. See
[`docs/SPEC.md`](docs/SPEC.md) for the agreed scope.

**Try it: <https://scottbez1.github.io/SmartKnobNLEDemo/>**

[![SmartKnob NLE demo video](https://img.youtube.com/vi/MiUR7Qf6pKA/maxresdefault.jpg)](https://youtu.be/MiUR7Qf6pKA)

## Features

- Any number of video and audio tracks, with mute, solo and hide. Drag a track's name to reorder it; tap the name (or right-click the header) to add a track above or below, move or remove it
- Picture and sound placed as linked clips that edit together (linked selection can be turned off)
- Selection and Blade tools; move (including across tracks), trim, split, delete, copy/paste, snapping, undo/redo
- Filmstrip thumbnails on video clips, waveforms on audio clips, stereo level meters
- Docked Inspector: transitions, zoom, position, rotation, crop (left/top/right/bottom) and opacity for picture, volume and keyframes for sound, or the selected transition's type and length
- Transitions library (Media pool → Transitions)
- Keyframes for every attribute: open a track's curves (curve button in the track header) to plot and edit any selection of attributes as separate lines, or use the ◆ buttons in the Inspector (see `docs/ENVELOPES.md`)
- Per-track snapping, edge highlight when the playhead sits on a cut, and a SmartKnob panel
- Cross dissolve and dip to black/white transitions
- Focus clips for screencasts: zoom in on an area, spotlight it (dim the rest), or both, with smooth ease in and out. Drag the area's box in the viewer; areas at the frame's edge zoom without black borders (see `docs/FOCUS.md`)
- Real-time canvas preview with mixed audio
- Frame-accurate export to MP4 or WebM, with audio (WebCodecs)
- Multiple projects (open, create, rename, duplicate, delete), autosaved in the browser
- SmartKnob with the three demo modes: press the knob to cycle **Scroll** (red), **Frames** (green) and **Speed** (blue). Starting playback in the editor switches the knob to Speed, set to the playing speed
- A built-in 1080p 24 fps demo project with clips from Big Buck Bunny
- Project settings for timeline size and frame rate (24, 25, 30, 50, 60 fps)

## Where things are stored

Everything stays in the browser, in IndexedDB (database `smartknob-nle`):

- `projects`: one record per project (the timeline as JSON, with name and dates)
- `media`: imported video and audio files as blobs, shared by all projects; a file is deleted when no project uses it
- `meta`: which project was open last

Demo clips are loaded from the site and not stored. Browsers give each site a
share of free disk (often several GB; the Projects dialog shows the current
usage and limit). Clearing site data deletes projects, and Safari on iPhone and
iPad may clear a site's data after 7 days without a visit.

## Keyboard

| Key | Action |
|---|---|
| Space | Play / stop |
| J / K / L | Play reverse / stop / play forward (press again for 2×, 4×, 8×) |
| ← / → | Previous / next frame |
| ↑ / ↓ | Previous / next edit point |
| Home / End | Timeline start / end |
| A / B | Selection tool / Blade tool |
| Ctrl+B or S | Split at the playhead |
| N | Snapping on/off |
| Ctrl+Shift+L | Linked selection on/off |
| T | Add a title |
| F | Add a focus (zoom / spotlight) at the playhead |
| Esc | Clear the selection |
| I | Show or hide the Inspector |
| Delete | Delete selected clips |
| Ctrl+C / Ctrl+V | Copy / paste at the playhead |
| Ctrl+Z / Ctrl+Shift+Z | Undo / redo |
| - / = | Zoom out / in (also pinch on touch, trackpad pinch or Ctrl+scroll) |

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

### Testing a CI build

Every push builds the site in GitHub Actions (`.github/workflows/ci.yml`) and
attaches it to the run as the **smartknob-nle-site** artifact. Download it from
the run's summary page, unzip it, and serve the folder over HTTP (opening
`index.html` directly from disk won't work). Use `localhost`, not `0.0.0.0` or a
network address: browsers only enable video decoding, export and Web Serial on
HTTPS or localhost. The app shows a warning when that's the problem:

```sh
cd smartknob-nle-site
python3 -m http.server --bind 127.0.0.1 8000   # then open http://localhost:8000
```

Pushes to `main` also deploy the site to GitHub Pages
(<https://scottbez1.github.io/SmartKnobNLEDemo/>). This needs the Pages source
set to "GitHub Actions" and the repository variable `PAGES_ENABLED` = `true`
(both are set here; forks have deploys off until they set them).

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
| `public/demo/` | Big Buck Bunny demo clips (© Blender Foundation, CC BY 3.0) and synthesized sound effects (CC0, `scripts/make-sfx.mjs`); see CREDITS.txt |
| `proto/` | `smartknob.proto`, vendored from the SmartKnob repo (`npm run proto` regenerates `src/smartknob/proto/`) |
| `tests/unit/` | Node test runner tests |
| `tests/e2e/` | Playwright tests, including a simulated SmartKnob behind a mocked serial port |

## Contributing

See [`CLAUDE.md`](CLAUDE.md) for the dependency rules (every new package needs
approval and a security review) and the commit message format.
