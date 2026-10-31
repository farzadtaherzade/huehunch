---
version: 1
slug: "src-app-page-tsx"
primary_target: "src/app/page.tsx"
related_targets: ["src/app/room/[code]/page.tsx"]
---

# Surface brief — HueHunch

## Scope & visitor mode
Two surfaces: landing `/` (Persuade — visitor creates or joins a room) and game `/room/[code]` (Operate — players play a full match).

## Audience, job, action, proof, constraints
Casual friends in a call; job: start a game in under 30 seconds. Primary actions: Create a room / Join with code (landing); describe, guess, lock (game). Proof: the board itself — the product is visible as the page. Constraints: no accounts, no images/assets beyond type and generated colors; everything must work on phone and desktop.

## Chosen direction & memorable moment
**Direction contract (user-pinned via interview; concept-seed roll skipped — brief pins the world):**

- **THESIS:** The color board is the entire identity — near-black ink canvas on which one fixed universe of 246 colors carries all saturation; refuses the category-default pastel "fun game" look and stock hero imagery.
- **OWN-WORLD:** Ink ground (#0e0e10) with hairline white borders at low alpha; Archivo family — Archivo Black display caps, Archivo regular/medium UI; single UI accent pawn-yellow; six fixed pawn colors; the 2×2 palette card with coordinate labels as the recurring motif; cells separated by the canvas itself (2px ink gaps).
- **STORY:** Visitor instantly understands: a wall of colors, one word, guess the cell. Creates or joins with a 4-char code. Players see turns, hints, pawns, reveals, scores.
- **FIRST VIEWPORT (landing):** Full-bleed color wall = the actual game board rendered edge-to-edge behind a dark scrim vignette at the center; HueHunch in Archivo Black huge; one-line tagline "Say a word. Find the color."; [Create a room] (yellow) + [Join with code] (outline) sit on the scrim; cells ripple/spotlight on pointer move (hover-gated).
- **FORM:** Grounded direction from the audience's world: paint-swatch wall / board-game-table hybrid; form rank 1 of user's chosen mockups (full-bleed color wall + board center stage); `seed: none (unavailable)`.
- **FINISH:** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.

**Signature interactions:** hero wall pointer-ripple; pawn drop (spring scale 0.9→1 + fade); round reveal stagger 40–60ms per pawn; lock press 100–160ms; hint arrival slide/fade 200ms.

## Unresolved decisions
Supabase keys absent: BroadcastChannel transport is the default (same-browser tabs); Supabase adapter ships env-gated and is untested against a live project — README documents setup. Voice chat is out of scope.
