# Explore Mode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** After the intro, every visit lands on a calm, look-only 2026 map with building names. A gold "الخريطة التفاعلية" button opens today's full interactive interface.

**Architecture:** Add an `'explore'` value to the app's `Phase`, between the arrival overlay and `'ready'`. The same map is used throughout. A new engine switch, `setInteractive(on)`, turns off building hover and click while dragging, zooming and rotating keep working. The UI is gated on the phase, plus an `explore` class on the root for CSS-only hiding.

**Tech Stack:** React 19 + TypeScript, MapLibre GL, Vite, plain CSS (`src/styles.css`).

**Spec:** `docs/superpowers/specs/2026-11-28-explore-mode-design.md`

## Global Constraints

- Every visit starts on explore. Nothing is saved across visits.
- There is no way back from interactive to explore.
- The button label is exactly `الخريطة التفاعلية`.
- `?skip`, `?gallery` and `?team` bypass explore and go to `'ready'`.
- The year stays on 2026 in explore. Day mode stays the default.
- There's no UI test framework in this repo (only `node --test` for `scripts/`). Each task is checked with `npx tsc --noEmit -p .` plus a scripted check in the browser preview (`masar` in `.claude/launch.json`, port 5179). Adding a UI test framework is out of scope.

## Review Focus

1. **The intro "skip" button.** Clicking skip during the intro must land on explore, not `'ready'`. Only the `?skip` URL bypasses explore. Checked in Task 2, step 4.
2. **Hovering a building just before the switch.** On the first mousemove after entering interactive, hover must resume. In explore, no gold outline may remain stuck on a building. Checked in Task 1, step 3.
3. **Keyboard in explore.** ⌘K, `/`, `M` and Esc must do nothing, so no search palette or assistant mic appears over the calm screen. Checked in Task 2, step 4.
4. **Zooming far out in explore.** Names hide below zoom 14 and reappear above it, and they never become clickable. Checked in Task 2, step 4.
5. **Phone width (375 px).** The button spans most of the width and doesn't overlap the zoom controls. Checked in Task 2, step 5.

---

### Task 1: Engine switch for building interaction

**Files:**
- Modify: `src/map/engine.ts` (class `CampusEngine`, `bind()` at ~L257-281)

**Interfaces:**
- Produces: `CampusEngine.setInteractive(on: boolean): void` and the read-only getter `interactive: boolean`, defaulting to `true`, so current behaviour is unchanged.

- [ ] **Step 1: Implement `setInteractive(on: boolean): void`**
  - When it is `false`:
    - the `mousemove` handler clears any hover feature-state, sets the cursor to `''`, does not call `ev.onHover`, and returns;
    - the `click` handler returns before `ev.onSelect`;
    - `picking` mode is untouched, because it never happens in explore.
  - Calling `setInteractive(false)` also clears the current `hoverId` state and calls `ev.onHover(null, 0, 0)` once.
- [ ] **Step 2: Type-check.** Run `npx tsc --noEmit -p .` and expect no output.
- [ ] **Step 3: Check in the browser.** Open `http://localhost:5179/?skip` and run this in the page:
  - `masar.setInteractive(false)`, then dispatch `mousemove` and `click` over a building centre (project `masar.map.project([31.6668, 26.4598])`);
  - expect the canvas cursor to be `''` and no `.drawer` element;
  - then `masar.setInteractive(true)` and move again: expect the cursor to be `'pointer'`.
- [ ] **Step 4: Commit.** Run `git add src/map/engine.ts && git commit -m "Add an engine switch to turn building hover and click off"`.

### Task 2: Explore phase in the app

**Files:**
- Modify: `src/App.tsx` (`Phase` type L26, load effect ~L106-121, `skip` ~L127, `onMove` L101, label effect ~L180-199, keyboard effect ~L307, render ~L327-470)
- Modify: `src/components/Hud.tsx` (new prop)
- Modify: `src/styles.css` (new `.enter-btn` and `.app.explore` rules)
- Modify: `README.md` (one line in the feature list)

**Interfaces:**
- Consumes: `CampusEngine.setInteractive(on: boolean)` from Task 1.
- Produces: `type Phase = 'loading' | 'intro' | 'arrive' | 'explore' | 'ready'`, and `Hud({ engine, compact }: { engine: CampusEngine | null; compact?: boolean })`, where `compact` hides `.coords`.

- [ ] **Step 1: Phase flow**
  - Add `'explore'` to `Phase`.
  - The arrival timeout and `skip()` go to `'explore'`, unless `bypass` is true.
  - `bypass` is computed once from `location.search` and is true for `skip`, `gallery` or `team`.
  - `?skip` keeps its current path straight to `'ready'`.
  - An effect on `phase` calls `engine.current?.setInteractive(phase === 'ready')` once the engine exists. Before `ready` the engine is non-interactive, which also covers the intro.
  - Add `enterInteractive = () => setPhase('ready')`.
- [ ] **Step 2: Explore UI**
  - The root `div.app` gets the class `explore` when `phase === 'explore'`.
  - The header shows for `ready || explore`. CSS `.app.explore .search-btn, .app.explore .tools { opacity: 0; pointer-events: none }` leaves only the brand visible.
  - Render `<Hud engine={eng} compact />` in explore and the normal `<Hud>` in ready.
  - Render a `<button className="enter-btn">` with a lucide `Sparkles` icon and the exact text `الخريطة التفاعلية`, only while `phase === 'explore'`. Its `onClick` is `enterInteractive`.
  - Everything else (TimeMachine, panels, drawer, tooltip, Assistant, compare, directions, film, gallery, team) keeps its current `ready` gating, so it stays hidden.
  - `.enter-btn` uses the gold gradient of `.play` and sits fixed at bottom centre (bottom 28px), padding 14px 28px, font-size 17px, with a soft gold glow and a fade/rise-in using the existing `.chrome` timing (0.8s).
  - At `max-width: 600px` it is `width: calc(100% - 32px)`. On phones the `.hud` already sits at `bottom: 150px`, so they don't collide.
- [ ] **Step 3: Labels and keyboard**
  - `onMove` also tracks `farZoom` (zoom < 14).
  - `labelsOn` is `phase === 'explore' ? !farZoom && !hidden.includes('faculty') : <current rule>`.
  - The label effect must not return early for `'explore'`. It already only skips `intro` and `loading`.
  - The label `onclick` does nothing unless the phase is `'ready'` (read it through a ref).
  - CSS `.app.explore .lbl { pointer-events: none; cursor: default }`.
  - The keyboard handler returns immediately when the phase is not `'ready'` (read it through a ref).
- [ ] **Step 4: Check in the browser** at `http://localhost:5179/`.
  - Wait for the intro to finish, or click the intro skip button. Expect `.enter-btn` to be visible and `.timeline` to have `hidden`.
  - Expect `.tools` to have opacity `0`, and `.lbl` elements to be visible with computed `pointer-events: none`.
  - Press `⌘K`, `/` and `m`: expect no `.palette` and no listening mic.
  - `masar.map.jumpTo({ zoom: 13.5 })`: expect labels hidden. Then `jumpTo({ zoom: 16 })`: expect them shown.
  - Click `.enter-btn`: expect `.timeline` without `hidden`, `.tools` at opacity `1`, `.enter-btn` gone, and clicking a building to open `.drawer`.
  - Load `/?skip` and expect no `.enter-btn`.
  - `read_console_messages` with `onlyErrors`: expect no new errors.
- [ ] **Step 5: Phone check.** Resize to the `mobile` preset, reload, and reach explore. Expect `.enter-btn` to be within the viewport with no horizontal scroll and not overlapping `.hud`. Take a screenshot as proof, then reset to `desktop`.
- [ ] **Step 6: README.** Add to the feature list: `- Explore first: after the intro every visit opens on a calm 2026 map with building names only; the gold "الخريطة التفاعلية" button opens the full interactive map. \`?skip\`, \`?gallery\` and \`?team\` go straight in.`
- [ ] **Step 7: Commit.** Run `git add src/App.tsx src/components/Hud.tsx src/styles.css README.md && git commit -m "Open on a calm explore view; the interactive map button reveals the full interface"`.
