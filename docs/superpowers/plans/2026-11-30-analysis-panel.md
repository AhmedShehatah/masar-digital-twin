# Analysis Panel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move every spatial analysis into its own toolbar button and panel, with a year row that switches the whole map.

**Architecture:** A new `AnalysisPanel` component wraps the existing `AnalysisSection` (unchanged controls) and adds a year row on top. `App.tsx` gains a third panel value, `'analysis'`, and a toolbar button; `LayersPanel` stops rendering analyses.

**Tech Stack:** React + TypeScript (Vite), lucide-react icons, existing CSS in `src/styles.css`.

**Spec:** `docs/superpowers/specs/2026-11-30-analysis-panel-design.md`

## Global Constraints

- Picking a year in the panel calls the same year switch as the timeline: `setPlaying(false); switchYear(y)`.
- Panels stay mutually exclusive (`panel: 'layers' | 'stats' | 'analysis' | null`).
- Arabic UI copy: button `التحليلات`, panel title `التحليلات المكانية`.
- No test runner covers `src/` (`npm test` runs only `scripts/*.test.ts`); verification is `tsc` plus the browser preview.

## Review Focus

- Selected analysis has no data for the current year (e.g. land cover in 2006): dimmed year buttons, existing "no data" note with jump links still works.
- Analysis without years (DEM, slope): year row still switches the map; card shows "ثابتة".
- Year switch while the 2006→2026 playback is running: playback stops, then the year switches.
- Narrow screens (≤860px): panel uses the `.layers` mobile placement, no horizontal overflow from the year row.
- Search hit of kind `cat` still opens the Layers panel (unchanged).

---

### Task 1: AnalysisPanel component and wiring

**Files:**
- Create: `src/components/AnalysisPanel.tsx`
- Modify: `src/components/LayersPanel.tsx` (drop `AnalysisSection` and the `analysis`, `ana`, `setAna`, `year`, `onYear` props)
- Modify: `src/App.tsx` (panel union, toolbar button after الطبقات, render the panel, pass trimmed props to `LayersPanel`)
- Modify: `src/styles.css` (year row styles)

**Interfaces:**
- Produces: `AnalysisPanel({ index, state, setState, year, onYear, onClose }: { index: AnalysisIndex; state: AnalysisState; setState: Dispatch<SetStateAction<AnalysisState>>; year: Year; onYear: (y: Year) => void; onClose: () => void })`
- Consumes: `AnalysisSection` (existing, same props minus `onClose`), `YEARS`, `rasterYears(layer)` from `src/data.ts`.

- [ ] **Step 1:** Create `AnalysisPanel` as an `<aside className="layers glass ana-panel">` with a `panel-h` header (title + close `X`), a `.ana-yearbar` row of `YEARS` buttons (`on` for the current year; `dim` when the selected raster is `byYear` and `rasterYears(active)` lacks that year; `aria-pressed`), then `<AnalysisSection …/>`.
- [ ] **Step 2:** Remove the analysis section and its props from `LayersPanel`.
- [ ] **Step 3:** In `App.tsx`, widen the `panel` type, add the toolbar button (lucide `ScanSearch`, label `التحليلات`, `on` when open, toggles like Layers) and render `{ready && panel === 'analysis' && analysis && <AnalysisPanel … />}`.
- [ ] **Step 4:** Add `.ana-yearbar` styles (5 equal buttons, gold `on`, reduced-opacity `dim`) next to the other `.ana-*` rules.
- [ ] **Step 5:** Run `npx tsc --noEmit -p .` — expected: no output, exit 0.
- [ ] **Step 6:** Browser check: open the panel, pick NDVI, click 2011 → timeline shows 2011 and the overlay changes; pick land cover → 2006/2011 dimmed; Layers panel shows no analyses; mobile width has no overflow; console has no errors.
