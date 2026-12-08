# Focus clips (zoom and spotlight)

A focus clip draws attention to one area of the picture, for example a button
in a screencast. Add one with the Focus button in the toolbar (or **F**). It
goes on a free video track above V1 at the playhead.

A focus clip has no picture of its own. While it plays it changes everything on
the tracks **below** it; tracks above it (titles, for example) are not zoomed.

## Effects

- **Zoom**: the area is scaled up to fill the frame.
- **Spotlight**: the frame stays as it is, and everything outside the area is
  dimmed (Dim, in %).
- **Zoom + spotlight**: both.

## Choosing the area

Select the clip. The viewer then shows the whole frame with the area as a box
(play, or deselect with Esc, to see the result):

- drag the box to move it, and its corners to resize it;
- for a zoom the box keeps the frame's shape, since that's what fills the
  screen; a spotlight box can be any shape;
- the box can't leave the frame, and the Inspector's Zoom setting resizes it
  around its centre (1× to 8×).

## At the edge of the frame

The zoomed view is always kept inside the picture. When the area is close to an
edge, the view slides inwards instead of showing black past the edge, so the
area stays fully in view (it may then sit off-centre). An area right in a corner
zooms into that corner.

## Easing

The zoom eases in from the full frame at the clip start and back out at its
end (Ease in/out, in frames; at most half the clip). Two focus clips placed
back to back pan straight from one area to the next, without zooming out in
between.
