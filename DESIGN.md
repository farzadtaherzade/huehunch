---
name: HueHunch
description: A party game where one word points at one color on a fixed wall of 246.
colors:
  ink: "#0e0e10"
  panel: "#17171a"
  raise: "#1f1f24"
  chalk: "#f2f0ea"
  mute: "#a3a3ad"
  accent: "#ffd84d"
  punch: "#e5484d"
  line: "rgba(255, 255, 255, 0.09)"
typography:
  display:
    fontFamily: "'Archivo Black', 'Archivo', ui-sans-serif, sans-serif"
    fontWeight: 400
    lineHeight: 1.05
    letterSpacing: "-0.02em"
  body:
    fontFamily: "'Archivo', ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "'Archivo', ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
  micro:
    fontFamily: "'Archivo', ui-sans-serif, system-ui, sans-serif"
    fontSize: "8px"
    fontWeight: 400
rounded:
  cell: "2px"
  control: "8px"
  card: "16px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "48px"
  section: "96px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "10px 24px"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.chalk}"
    rounded: "{rounded.control}"
    padding: "10px 24px"
  input:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.chalk}"
    rounded: "{rounded.control}"
    padding: "10px 12px"
  panel-card:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.chalk}"
    rounded: "{rounded.card}"
    padding: "16px"
---

# Design System: HueHunch

## Overview

**Creative North Star: "The paint-chip wall in a dark games parlor."**

HueHunch looks like a wall of paint swatches lit in a dark room: a near-black ink canvas (`#0e0e10`) on which the only saturated things are the colors players are hunting. Chrome — panels, rails, buttons — stays quiet and neutral so the board reads as the protagonist at any distance. The 2×2 palette card with its coordinate labels is the brand motif and appears anywhere the game's central mechanic needs representing.

Density is low and confidence is high: display type is heavy and tight, hairlines (white at 9% alpha) do the separating, and color is spent on meaning (board cells, pawns, one action) rather than decoration. Playfulness comes from the palette itself and from pawn choreography, never from ornament.

**Key Characteristics:**
- Ink ground with hairline borders; panels are one step lighter (`#17171a`), raised elements two (`#1f1f24`).
- One fixed color universe (24 hue columns × 10 lightness rows + 6-step grayscale strip) — cells separated by the canvas showing through 1–2px gaps.
- Coordinate labels (`B15`-style) always ride with color: color is never the only carrier of information.
- Motion is transform/opacity only, 150–250ms, strong ease-out; pawns drop, reveals stagger.

## Colors

A restrained neutral system whose single accent exists to point at actions, while the board's 240+6 formula colors carry all saturation in the product.

### Primary
- **Pawn Yellow** (`#ffd84d`): the action color — primary buttons, lock states, target ring, score highlights. Its rarity is the point.

### Secondary
- **Punch Red** (`#e5484d`): errors, urgent timers (≤10s), "left the room" markers. Also pawn color #1.

### Tertiary
- **Pawn Spectrum** (6 fixed values: `#e5484d` `#ffb224` `#46a758` `#0090ff` `#8e4ec6` `#e93d82`): player identity dots, assigned by join order. Used at 10–12px with a white ring so they read on any cell.

### Neutral
- **Ink** (`#0e0e10`): page ground and the gridlines between board cells.
- **Panel** (`#17171a`): cards, rails, the hero form.
- **Raise** (`#1f1f24`): hover surface, selected chips, disabled buttons, highlighted player rows.
- **Chalk** (`#f2f0ea`): primary text.
- **Mute** (`#a3a3ad`): secondary text, coordinate labels (≥4.5:1 on ink).
- **Line** (`rgba(255,255,255,0.09)`): all hairline borders and dividers.

### Named Rules
**The Ink Carries the Color Rule.** All saturation belongs to board cells, pawns, and the palette card. UI chrome never competes: if an element isn't game data, it's neutral.
**The Yellow Is the Action Rule.** One primary action per view wears Pawn Yellow; everything else is outline or ghost.
**The Coordinates Rule.** Every color cell is labeled (letter+number); color-only information is banned from gameplay meaning.

## Typography

**Display Font:** Archivo Black (self-hosted via next/font; fallback Archivo, system sans)
**Body Font:** Archivo (variable, 400–700)

**Character:** A poster-grotesk pairing — heavy compressed-feeling caps that shout a game title, and a workhorse sans that keeps scores, timers, and hints legible at a glance.

### Hierarchy
- **Display** (Archivo Black, 48–96px, tracking −0.02em): game title, section headings, room code, hint words.
- **Title** (Archivo 600–700, 18–20px): panel headings ("The word so far").
- **Body** (Archivo 400, 14–16px, 1.5 line-height): descriptions, FAQ answers, 65ch max.
- **Label** (Archivo 500, 11–12px): coordinate labels, captions, "host"/"locked" tags.
- **Numerals** (`.tabular`, font-variant-numeric: tabular-nums): scores, timers, coordinates — always tabular.

## Layout

Three-zone game table on desktop: players rail (200px) left, color board center (flexible, the visual protagonist), hints + card rail (280px) right, inside a 1720px max container with 20–24px gutters. Mobile stacks in play order: header → board → action → hints → players. Landing sections breathe at ~96px vertical rhythm with more space above headings than below.

## Elevation & Depth

Flat by default; depth comes from surface steps (ink → panel → raise), not shadows. One shadow exists — the hero form's soft drop (`0 18px 50px -12px rgba(0,0,0,0.8)`) — used because the form floats over a vivid wall and needs a dark seat. No other shadows; overlapping moments (pawns over cells, intro panels) use z-order and hairlines.

## Shapes

Cells are near-square tiles at 2px radius separated by the canvas itself. Controls (buttons, inputs, chips) use 8px; cards and panels 16px. Pills are for small controls only (round chips, pawn dots). Hairline borders (white 9%) outline every panel; focus is a 2px Pawn Yellow outline offset 2px.

## Components

### Buttons
- **Shape:** 8px radius.
- **Primary:** Pawn Yellow background, ink text, font-semibold; hover scales 1.02, active 0.98 (150ms ease-out). Disabled: Raise background, Mute text — never a faded accent.
- **Outline:** transparent on Line border, chalk text; hover tints border+text yellow.

### Inputs
- **Style:** ink background, Line border, 8px radius; placeholder at 50–60% Mute.
- **Focus:** border shifts to Pawn Yellow (plus the global outline ring).

### Cards / Containers
- **Shape:** 16px radius, Panel background, Line border, 16px internal padding.
- **Shadow Strategy:** none (see Elevation).

### Color Board (signature)
- 24×10 hue/lightness grid + 6-step grayscale strip, coordinate labels at 8px in the gutters, 1–2px ink gaps.
- Cells scale 1.12 on hover (pointer devices only); a picked cell gets a 2px white inset ring.
- Pawns: 10–12px dots, white ring + 1px ink shadow; first placement drops in at 200ms ease-out, moves between cells slide (FLIP-measured transform, 250ms); reveals stagger 50ms per pawn. Round 2 dims cells outside the locked column. Full keyboard roving-tabindex navigation with arrow keys.

### Score Track (signature)
- A slim grayscale pawn strip above the board: START → FINISH ramp cells, one pawn per player resting at their score, sliding forward (FLIP transform, 250ms) when points land at the judging pause. Hosts pick 15 or 30 spaces.

### Palette Card (signature)
- 2×2 color squares (8px radius) with coordinate labels beneath; the bottom-right slot is the target — ringed in Pawn Yellow with a "target" tag when revealed.

## Do's and Don'ts

### Do:
- **Do** pair every color with its coordinate label (The Coordinates Rule).
- **Do** keep UI durations at 150–250ms with `cubic-bezier(0.23, 1, 0.32, 1)`; pawns drop at 200ms; reveals stagger 40–60ms.
- **Do** honor `prefers-reduced-motion`: fades stay, movement goes.
- **Do** use tabular numerals for anything that counts (scores, timers, coordinates).

### Don't:
- **Don't** introduce a second saturated accent — yellow acts, red warns, pawns identify, the board plays.
- **Don't** put color names, hexes, or emoji in hints; the describer speaks in objects.
- **Don't** shadow panels or add glass/blur chrome; depth is surface stepping.
- **Don't** reshuffle or re-derive the board between sessions — the fixed universe is the product (PRODUCT.md principle 3).
