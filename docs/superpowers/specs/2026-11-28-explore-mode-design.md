# Explore mode before the interactive map

Date: 2026-11-28 · Size: small change

## Why

First-time visitors see the full toolset straight after the intro (toolbar, search, time bar, panels, assistant) and can feel overwhelmed. They should first land on a calm 2026 map they can look around, and open the full interactive map when they choose to.

## Goals

- After the intro, every visit lands on an **explore** screen: the 2026 campus in 3D with building names, and nothing else to operate.
- One button, **"الخريطة التفاعلية"**, switches to today's full interface.

## Non-goals and anti-goals

- No changes to what the interactive map does once opened.
- No memory across visits: every visit starts on explore (chosen over "first visit only" so it behaves the same on shared PCs).
- No button to go back to explore from the interactive map.
- **Failure even if it works:** anything in explore that looks clickable but isn't (a hand cursor, a hover outline, a label that lifts on hover), or explore still feeling busy.

## Approaches considered

1. **Add an explore stage to the app's existing flow** (chosen). The flow becomes loading → intro → arrival → **explore** → interactive. It uses the same map instance, so the switch into the interactive map is smooth, and it's the smallest change.
2. A separate explore page with its own map. Rejected: it loads the map twice and breaks the smooth switch.
3. A click-blocking layer over the map. Rejected: it also blocks dragging and zooming, so visitors couldn't explore.

## Design

**Flow:** `Phase` gains `'explore'`. When the arrival overlay ends, the app goes to `explore` instead of `ready`. Pressing the button goes from `explore` to `ready`.

**On screen in explore:**
- The brand (logo, MASAR and the tagline), top corner as today.
- The zoom and compass controls from `Hud`. The coordinates readout is hidden, because it's noise for a first-time visitor.
- One large gold **"الخريطة التفاعلية"** button, bottom centre, in the app's existing gold style (like the play button). On a phone it spans most of the width.

**Hidden in explore:** the top toolbar and search, the time bar, layers and stats panels, the building card, the tooltip, directions, compare, the assistant, and the film, gallery and team.

**Map behaviour in explore:**
- Drag, zoom, rotate and tilt work as today.
- A new engine switch turns building interaction on and off (for example, `engine.setInteractive(false)`). When off: no hover outline, no hand cursor, no `onHover` or `onSelect` calls, and clicks do nothing.
- The year stays on 2026.
- Day mode, as today's default.

**Building names in explore:**
- Shown from the start, not only once zoomed in past 15.2.
- They don't react to the mouse: no click, no hover lift, default cursor.
- **My call:** hide them only when zoomed far out (below about 14), so they don't pile up into clutter.

**Keyboard in explore:** ⌘K and `/` (search), `M` (assistant mic) and the Esc actions do nothing.

**Switching to interactive:** the button fades out, the existing `.chrome` elements fade in as they do today, building interaction turns on, and labels go back to today's rule (visible when zoomed in, clickable).

**Direct links:** `?skip`, `?gallery` and `?team` bypass explore and open the interactive map as they do now, because whoever shared the link wants that view.

## Left to the builder

- The exact button styling and fade timing, within the existing design language.
- Whether `Hud` takes a prop to hide the coordinates, or explore renders only the controls.
- Updating the README feature list with a line about explore mode.
