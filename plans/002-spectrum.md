# 002 — Ripple the spectrum around the active shade

- Status DONE
- Commit d46af10 plus the current local redesign
- Severity HIGH
- Category Physicality
- Scope src/app/page.tsx and src/app/landing.css

## Problem
src/app/page.tsx:78 currently uses
```
input.value = String(Math.round(window.scrollY * 1000 / Math.max(distance, 1)));
```
The interaction needs feedback tied to its changing state.

## Target and steps
Keep the native range, keyboard controls, direct thumb and sticky track. Follow scroll position and drag with a smooth local wave over the nearest five bars. Use an extra hover lift on fine pointers. Apply transforms directly to the bars, up to 1.24 scaleY over 160ms. Restore progress on leave. Avoid measuring each bar. Test endpoints and reversal while scrolling.

## Conventions and boundaries
Use the existing transform and opacity pattern in src/app/landing.css:134 and --ease-out from src/app/globals.css (cubic-bezier(0.23,1,0.32,1)). Keep interaction transitions interruptible. Use (hover:hover) and (pointer:fine) for hover. Drop travel for prefers-reduced-motion:reduce and keyboard actions, preserving static feedback. No new dependencies or changes to game logic. If the excerpt has drifted, verify the baseline before editing.

## Verification
Run npm run build and npm run lint in the integrated checkout. Expect both to pass. Check rapid input, touch and keyboard at 390 and 1440 pixels. Review at 10% playback speed for jumps and repeat with reduced motion. Verify the controls stay usable throughout.
