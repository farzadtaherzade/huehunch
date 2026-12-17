# 001 — Deal the practice card and react to guesses

- Status DONE
- Commit d46af10 plus the current local redesign
- Severity HIGH
- Category Interruptibility
- Scope src/app/page.tsx and src/app/landing.css

## Problem
src/app/page.tsx:44 currently uses
```
<div className="hand" key={index}>
```
The interaction needs feedback tied to its changing state.

## Target and steps
Keep the hand mounted. On pointer next/previous, use a small directional offset up to 15% and 8 degrees settling in 240ms from the current transform. Give the backing cards a staggered opening fan. Follow the pointer with a separate perspective tilt under 6 degrees and direct pupil transforms, scoped to the deck. Reset on exit. On success smile and lift, float +3, on miss look surprised and shake briefly. Retain accessible text and let rapid changes cancel stale feedback. Gate hover and press motion including existing mobile hover effects.

## Conventions and boundaries
Use the existing transform and opacity pattern in src/app/landing.css:134 and --ease-out from src/app/globals.css (cubic-bezier(0.23,1,0.32,1)). Keep interaction transitions interruptible. Use (hover:hover) and (pointer:fine) for hover. Drop travel for prefers-reduced-motion:reduce and keyboard actions, preserving static feedback. No new dependencies or changes to game logic. If the excerpt has drifted, verify the baseline before editing.

## Verification
Run npm run build and npm run lint in the integrated checkout. Expect both to pass. Check rapid input, touch and keyboard at 390 and 1440 pixels. Review at 10% playback speed for jumps and repeat with reduced motion. Verify the controls stay usable throughout.
