# HABIT Finance Workstation — Milestone 1 (Discovery & Design)

## Event playback format (one paragraph)

A **playback event** is a researcher-defined, ordered list of **cues** that the client replays on a timeline: each cue has a **relative offset in milliseconds** from session start (or from the previous cue), a **channel** that maps to a UI region (`ticker`, `news`, `alert`, `executive_comms`, `market_panel`), and a **payload** (short headline text, numeric level or delta, structured table row, or link to a vignette asset). The Playback Plugin advances the session clock, and when a cue’s time is reached it **materializes** that payload in the correct tile without requiring live market data—so new vignettes are added by authoring JSON (or CSV rows) that follow this schema, validating that every run is reproducible for research.

---

## Static mockup — Analyst Console (for approval)

**Intent:** Institutional analyst workstation, not a chat app. **Visual language matches the main HABIT site:** white background, dark navy (`#0f172a`) headings and primary actions, light gray body text, rounded cards with thin borders, generous whitespace—not a full-screen dark trading terminal. The SOW still calls for credible financial *decision support* and time-synced *signals*; the mockup shows that as a clean **bento dashboard** (scenario, signals, risk, alerts) plus **Expert Assistant**, without mimicking a live stock exchange floor.

**Regions (left-to-right, top-to-bottom):**

| Region | Purpose |
|--------|--------|
| **Top bar** | Product name, session / scenario label, optional timer, connection or session status |
| **Main grid (bento)** | Tiled panels: market summary, news stream, positions or risk summary, alerts—each fed by playback channels |
| **Right sidebar** | **Expert Assistant**: persistent LLM context, analysis and decision support; compact transcript + input |

**Visual reference:** `docs/finance-analyst-console-mockup.png` (static mockup image in this repo).

**Approval:** UI mockup and layout direction should be signed off by internal liaison (per SOW) before implementation of interactive playback and skins.

---

## Next verification step (after approval)

Prototype **local playback**: one JSON file with 5–10 cues → timer-driven updates to placeholder tiles → no backend required.
