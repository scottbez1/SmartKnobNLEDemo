# Clip parameters, envelopes and control surfaces

Status: every clip attribute (volume, zoom X/Y, position X/Y, rotation,
crop left/top/right/bottom, opacity) can be static or keyframed, edited in the Inspector or in a track's
automation area. Playback speed and control surfaces (FaderBuddy) are planned;
this note records the design so they fit.

## Editing

- **Automation area:** the curve button in a track header opens an area under
  the track. "+ Attribute" picks which parameters to plot; each is its own
  coloured line, scaled to its own range. Click a parameter's chip to edit its
  line: drag the line (a constant value, or the whole curve once keyed),
  double-click to add a keyframe, drag a point to move it, double-click a point
  to remove it. "◆ at playhead" adds a keyframe for the clip under the playhead.
  Which tracks are open and which curves they show are view settings: saved
  with the project, but not undo steps.
- **Inspector:** each parameter has a ◆ button that adds or removes a keyframe
  at the playhead. Once a parameter has keyframes, its slider and number set the
  value at the playhead (adding a keyframe there), like Resolve.

## Model

- **Parameters** are listed once, in `src/core/params.ts` (`PARAMS`): id, label,
  unit, range, default, whether it applies to picture or sound, and whether it
  can be keyframed. The attributes drawer is generated from this list.
- **Static values** live on the clip as `clip.attrs[paramId]`. Defaults are not
  stored.
- **Keyframes** live on the clip as `clip.envelopes[paramId]`: sorted points
  `{ t, v }`, linear in between, flat outside.
  - `t` is in **source frames** for media clips, so keyframes stay with the
    picture/sound when the clip is moved, trimmed or split, and both halves of a
    split keep them. For titles, `t` counts frames from the clip start.
  - Each parameter says how keyframes combine with its static value
    (`envelope` in the registry): volume keyframes are dB offsets on top of the
    static volume; every other parameter's keyframes are its value.
  - `paramAt(clip, id, t)` gives the value at any time; the renderer and audio
    use it, so preview and export match.
- **Crop** is in percent of the frame from each edge, applied in the clip's own
  coordinates (before zoom, position and rotation), so the cropped picture moves
  and rotates as one piece.
  - For volume, the keyframe value is added to the static value (both in dB).
    Dragging the volume line moves the static value; points move the keyframes.
- Audio applies volume on its own gain node (after the transition fades), so
  playback and export sound the same.

## Addressing (for control surfaces)

Every editable value is addressed as **(clip id, parameter id)**, plus a
**time** for keyframed parameters. Anything that reads or writes values (the
drawer, the timeline line, a future FaderBuddy) should go through
`paramValue` / `withParam` and `evalEnvelope` / `addPoint` / `movePoint`, so
that behaviour (clamping, defaults, undo) is the same everywhere.

A future control-surface layer would add:

- **Bindings:** fader N → (target, param), where the target is "the selected
  clip", "the clip under the playhead on track X", or a fixed clip.
- **Two-way updates:** on playhead moves and edits, send each bound fader the
  current value (`static + envelope at the playhead`) so motorized faders follow.
  On fader moves, write either the static value or, in "write" mode, a keyframe
  at the playhead (like touch/latch automation on a mixing desk).
- **Undo grouping:** a fader gesture (touch to release) becomes one undo step,
  the same as a slider drag in the drawer (preview while moving, commit on
  release).

The hardware, firmware and protocol for FaderBuddy are still open, so none of
this is implemented yet.

## Playback speed (planned)

Speed changes a clip's length, which makes it different from other parameters:

1. **Constant speed** first: `attrs.speed` (percent). The clip's timeline length
   becomes `sourceLength / speed`, and the source frame at timeline frame `f` is
   `sourceIn + (f - start) * speed`. Changing speed would keep the clip's start
   and change its end, overwriting or leaving a gap after it (an option to ripple
   the following clips would come with ripple editing). Audio would use
   `playbackRate` (pitch changes) or a time-stretch later.
2. **Speed ramps** (keyframed speed) next: the source position becomes the
   integral of speed over time, `src(f) = sourceIn + ∫ speed`. Store speed
   keyframes in **timeline frames relative to the clip start** (not source
   frames), and cache the integrated time map. Moving a speed keyframe up/down
   changes how much source is consumed, so either the clip length changes (end
   moves) or, with the length locked, the source out-point moves; the UI should
   let the user choose, and show the source range used as a ghost (like the trim
   ghost).

Everything that maps timeline to source frames (`sourceFrameFor` in
`core/compose.ts`, trim limits in `core/timeline.ts`, audio scheduling,
thumbnails and waveforms) would go through one time-map function so speed is
handled in one place.
