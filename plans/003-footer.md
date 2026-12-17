# 003 — Lift the wordmark letters in sequence

- Status DONE
- Commit d46af10 plus the current local redesign
- Severity MEDIUM
- Category Cohesion
- Scope src/app/page.tsx and src/app/landing.css

## Problem
src/app/landing.css:148 currently uses
```
.lessons article > *, .questions details, .wordmark span, .landing section[id] h2 {
```
The interaction needs feedback tied to its changing state.

## Target and steps
Separate wordmark from generic entry. Stagger eight letters by 40ms or equivalent view progress. Lift from 25% below, overshoot by 5%, settle at baseline within 280ms per letter. Lift individual letters on fine hover via a separate layer or transition. Keep the last letter visible at scroll end even in short windows.

## Conventions and boundaries
Use the existing transform and opacity pattern in src/app/landing.css:134 and --ease-out from src/app/globals.css (cubic-bezier(0.23,1,0.32,1)). Keep interaction transitions interruptible. Use (hover:hover) and (pointer:fine) for hover. Drop travel for prefers-reduced-motion:reduce and keyboard actions, preserving static feedback. No new dependencies or changes to game logic. If the excerpt has drifted, verify the baseline before editing.

## Verification
Run npm run build and npm run lint in the integrated checkout. Expect both to pass. Check rapid input, touch and keyboard at 390 and 1440 pixels. Review at 10% playback speed for jumps and repeat with reduced motion. Verify the controls stay usable throughout.
