# Web Video Editor — agreed spec & SmartKnob protocol notes

Interview completed 2026-11-28. Implementation hasn't started; it was paused until a session with package-manager network access is available (a Claude Code cloud session).

## Agreed functionality

- **Delivery:** both — source in this private repo (`scottbez1/SmartKnobNLEDemo`), plus a hosted build. Web Serial needs a top-level secure context, so the hosted page may not get serial access inside an embedded viewer.
- **SmartKnob code:** depend on the `smartknobjs` packages (`smartknobjs-core`, `smartknobjs-webserial`, `smartknobjs-proto`) from `scottbez1/smartknob/software/js/packages`. They're unpublished, so use a git/workspace dependency, or vendor them as workspace packages. `smartknobjs-proto` is generated with `pbjs`/`pbts` from `proto/smartknob.proto` (protobufjs ^6).
- **Media:** video files (MP4/WebM), audio files, text/title clips. No still images.
- **Tracks:** any number of video and audio tracks. Upper video tracks composite over lower ones; audio tracks mix. Tracks can be added and removed, with mute/solo/hide.
- **Editing:** move clips (including across tracks), trim edges, razor split at the playhead, delete, snapping to edit points and the playhead. Undo/redo and copy/paste.
  - Not in scope: ripple edits, per-clip property panel (volume/opacity/PiP).
- **Transitions:** cross dissolve and dip to black/white.
- **Preview:** real-time canvas compositing.
- **Export:** WebCodecs, frame-accurate offline render to MP4/WebM including mixed audio. Needs a muxer such as `mp4-muxer`/`webm-muxer`.
- **Persistence:** autosave of timeline and imported media to the browser (IndexedDB/OPFS).

## SmartKnob integration — keep exactly the demo's 3 modes

Not in scope: knob trim/nudge modes. Possible later work: extra option buttons, or "hold while spinning to move".

Reference: `software/js/packages/example-webserial-timeline/src/App.tsx` in `scottbez1/smartknob`. The mode is identified by `config.text`. Pressing the knob cycles Scroll → Frames → Speed. The first `press_nonce` change after connecting is ignored.

| Mode | text | Positions | Width | Detent | Snap | Other |
|---|---|---|---|---|---|---|
| Scroll | `SKDEMO_Scroll` | 0…round((totalFrames−1)·zoomPxPerFrame/5) | 8° | 3 | 0.7 | Magnetic `detent_positions` = 5 nearest edit points. Hue 0 |
| Frames | `SKDEMO_Frames` | 0…totalFrames−1 (1 frame/position) | zoom-scaled (see below) | 1 | 1.1 | Hue 120°·255/360 |
| Speed | `SKDEMO_Speed` | −6…+6, with the min/max closed to 0 at the timeline start/end | 30° | 1 | 0.5 | `snap_point_bias` 0.4; hue 240°·255/360 |

- **Scroll:** 5 timeline-pixels per knob position, so it depends on zoom. On a zoom change, re-send position, sub-position and max position, and bump `position_nonce`. Detents go on **the clip edges of all tracks**, plus timeline start and end. On a detent position, the playhead jumps to the exact edit frame.
- **Frames:** detent width scales with timeline zoom: 0.6° per timeline pixel per frame, clamped to 1.2°–15° (was a fixed 1.8°; changed on request 2026-12). A zoom change re-sends the config with a new `position_nonce`.
- **Speed:** normalized = pos + sign(sub)·lerp(|sub|, 0.1→0.9 ⇒ 0→1); speed = sign·2^(|n|−1), truncated to 0.1. Playback is advanced on a 20 ms tick. Reverse playback uses **seek-stepping** (step the playhead back and seek the decoders).
- **States to ignore:** a state whose `config.text` doesn't match the current mode.

### Wire protocol (verified against firmware `serial_protocol_protobuf.cpp`)

- **Port:** Web Serial at 921600 baud. Filters: CH340 `0x1a86:0x7523` and ESP32-S3 `0x303a:0x1001`.
- **Opening:** send 8 × `0x00` on open. The firmware starts in its plaintext protocol, and any `0x00` byte switches it to protobuf.
- **Framing:** `protobuf || CRC32 (little-endian)` → COBS → `0x00` delimiter, in both directions. `protocol_version = 1`. Packets of 4 bytes or fewer, or with a bad CRC, are dropped, and the firmware logs them.
- **Host → knob (`ToSmartknob`):** `{protocol_version, nonce, smartknob_config | request_state}`.
  - The firmware ACKs every packet immediately and ignores a repeat of the last nonce.
  - The host sends one message at a time, retries every 250 ms until it gets the ACK, and flushes the queue if it grows past 10.
- **Knob → host (`FromSmartKnob`):** `ack{nonce}`, `log{msg}`, or `smartknob_state{current_position, sub_position_unit, config, press_nonce}`.
  - State is sent on change (at most every 5 ms), at least every 5 s, and on `RequestState`.
- **Config semantics:**
  - `position` and `sub_position_unit` are only applied when they differ from the *previous config*. Bump `position_nonce` (must be < 256) to force them.
  - `max < min` disables bounds.
  - At most 5 `detent_positions`. Keep re-sending the nearest 5 as the knob turns.
  - `led_hue` is 0–255.

## Implementation notes

- The stack is Vite + React + TypeScript, tested in Playwright with a mocked serial port.
- This needs npm registry access: the default Claude Code cloud environment ("Limited" with package managers allowed) has it.
