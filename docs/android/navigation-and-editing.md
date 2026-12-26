# Navigation and editing on a phone

How the Android app is used. Everything the web app does by tap still works the same; this lists what was added or
changed for fingers. Sizes are CSS px, which are dp in the app.

## Places

Projects, the editor, the cut list and More are in the bottom bar, as on the web. Back closes the nearest open thing:
tip, dialog, menu, measuring, full screen, the sheet, the piece list, room drawing (asks), selecting several, the cut
list, the piece inside a project, the place. On Projects with nothing open, Android takes Back and shows its own preview
of the home screen.

## The drawing gets the screen

| Need | How |
| --- | --- |
| More room | The sheet stays at its lowest stop when something is selected; the adjust bar carries the common changes |
| All of the screen | **Full screen** in the view row hides the bars of the app and of Android; Back or the same button leaves |
| Closer | Pinch, or **Drawing tools › Zoom in**. Lines, labels and handles keep their size on the glass |
| Move about | One finger on an empty part while zoomed in, two fingers anywhere |
| Never edit by accident | **Drawing tools › Look only**: one finger always moves the drawing |
| Everything again | **Show the whole drawing** |

Zoom is kept for each drawing (front, back, plan, each wall) and comes back after Android has ended the app. A selected
space that is out of sight moves into view. Held sideways, the sheet becomes a panel beside the drawing.

## Selecting

1. **Tap** selects, and a second tap goes one level deeper, as on the web.
2. **Long press** (0.5 s) opens **What is here**: everything under the finger by name, from the outside in. It reaches
   parts that are small, covered or on top of each other.
3. **Up one level** is in the adjust bar and the tools.
4. **Select all pieces** is in the tools; **Select** still takes several one by one.

## Changing a size

The adjust bar shows for the selected space or piece.

| Need | How |
| --- | --- |
| Exact | Tap the number, type, Done. A number that does not fit is refused, with the range |
| Fine or coarse | − and + move by the step: 1, 10 or 100 mm |
| Far | Hold − or +: it counts on, faster and faster, with a tick each step, and makes **one** change on release |
| Change of mind | Slide off the button before releasing, or Undo once |
| Place of a piece | Arrows move it by the same step; turning goes by 1°, 15° or 90° |
| By eye | Drag a divider or a piece. The number shows above the finger, and a snap is felt |

In a row of parts, a part set to share the room gives or takes the difference. When none does, the part beside it does,
so the parts always add up. This also holds for a drag in the web app, which could leave a split that does not add up
before.

## Gestures and who gets them

| Fingers | On | Does |
| --- | --- | --- |
| One, moved under 8 px | anything | Tap |
| One, still for 0.5 s | a drawing, not a handle | What is here: at once, or when the finger lifts if something there can be dragged |
| One, moved | a handle, divider or piece | Drags it |
| One, moved | elsewhere, zoomed in | Moves the drawing |
| Two | a drawing | Zoom and pan. A drag under way is cancelled first, so nothing changes |
| Any that Android takes over | – | Cancelled; the design is as before |

**Look only** takes every handle, count and the adjust bar off the drawing: one finger then always moves it.

Every gesture has a button: zoom, moving the zoomed drawing, whole drawing, steps, turning, up, select all. After a step
a screen reader hears the new number or place, or the range when it was refused. All are named for a screen reader. Exact
numbers do not need a drag anywhere.

## Measuring

**Drawing tools › Measure between two points**, then tap twice. A point within 18 px of an edge of a board or piece goes
to it exactly. The line shows the distance and both directions. Fingers can still zoom and move between the taps. It works
on the 2D drawings, not in 3D (G-745). While measuring, a tap selects nothing. It ends with Done, Back, 3D or another
screen; an edit drops the points.

## Files

A file the app makes asks what to do with it: save to the phone, send to another app, or open in another app. Backing
out of Android's screen returns to that question. A design file, a backup or a design link opened from another app asks
before it opens. A picture field asks **Take a photo** or **Choose a picture**.

## Not losing work

- Leaving the app commits a number being typed, saves the design and updates the safety copy.
- When the storage was emptied, the app asks whether to restore the safety copy, and does not write over it until that is
  answered. What a restore could not read stays in the copy.
- When Android ends the app, it opens again at the same place, view, zoom and selection. A space selected inside a
  piece of a project is selected again too (G-746, not yet verified).
- When Android has cleared the app's storage, the app offers the safety copy. Not taking it leaves it alone; dropping
  it is a second question.
