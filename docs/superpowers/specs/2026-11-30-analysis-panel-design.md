# Analysis panel — design (small change)

**Intent.** The spatial analyses (NDVI, SAVI, CCI, LST, land cover, DEM, slope, and the network/water
analyses) are buried at the bottom of the Layers panel. Give them their own toolbar button and panel where
the viewer picks the analysis and the year in one place.

**Goals.** A dedicated "التحليلات" toolbar button; a panel with a year row plus every analysis; the Layers
panel keeps only the basemap and the building/land toggles.

**Non-goals.** No new analyses, no change to how overlays render, no independent analysis year.

**Decided with the user.**
- All analyses move, image ones and network/water ones.
- Picking a year in the panel switches the whole map (buildings, satellite photo, analysis), same as the timeline.

**Approaches.**
1. *Chosen:* new toolbar button → new side panel (same pattern and styling as Layers/Stats), reusing the
   existing `AnalysisSection` with a year row added on top. Reuses working controls.
2. Floating picker over the map — rejected: duplicates controls and breaks the existing panel pattern.
3. Separate full-screen analysis view — rejected: far bigger than asked and hides the map context.

**Design.**
- Toolbar: button next to الطبقات, toggles `panel === 'analysis'`; panels stay mutually exclusive.
- Panel (`AnalysisPanel`): header with close; year row 2006…2026 (current highlighted, years without data
  for the selected image analysis dimmed but clickable, calling the same year switch as the timeline);
  then the existing image-analysis pills/card and the network/water chips.
- `LayersPanel` no longer renders `AnalysisSection` and drops its analysis props.

**Left to the builder.** Icon choice, exact dimming style, mobile layout following the Layers panel's rules.
