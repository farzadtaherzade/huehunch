# HueHunch

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

**Say a word. Find the color.** A free online party game for 3–6 players: one player describes a secret color with a single object word — *"pool"*, *"Shrek"*, *"moss"* — and everyone else hunts the exact cell on a wall of 246 colors.

No accounts, no download. Create a room, share the 4-character code, argue about green.

![HueHunch landing — the color wall is the hero](docs/screenshots/hero.png)

## How a turn plays

1. **Draw** — the describer secretly gets a 2×2 card of four colors from the wall. The bottom-right one is the target. Nobody else sees it.
2. **Describe** — one object word per round, three rounds. No color names, no letters. *"Shrek"*, then *"swamp"*, then *"ogre"*.
3. **Hunt** — after each word, every guesser moves their pawn once and locks. When all pawns are in, the table sees where the hunches landed.

Exact hits score **3 / 2 / 1** points (round 1 pays most); landing on one of the card's other three colors scores 1; the describer earns +1 per exact hit their words produce. The host picks 1–3 laps — a lap is everyone describing once — and every phase runs on a timer, so nobody can stall the room.

![Revealed: the card, the target, the points](docs/screenshots/turn-summary.png)

## Features

- **One fixed color universe** — 24 hue columns × 10 lightness rows plus a grayscale strip, coordinate-labeled `B15`-style like the board-game classic that inspired it. The board never changes, so regular groups learn its geography.
- **Real-time rooms** — share an invite link; friends open it and name themselves. Up to 6 players, live rosters, per-phase timers with auto-advance.
- **Anti-stall by design** — every phase has a deadline; if the host's tab is throttled in the background, other clients nudge it back to life over the channel.
- **Race to the finish** — the board's top strip is a score track: pawns visibly advance as players score. Hosts pick a **Short (15)** or **Long (30)** track; first pawn to FINISH wins.
- **Leaves don't break games** — a describer who disconnects voids their turn, scores nothing, and the table moves on.
- **Built-in coach** — first-time players get a 4-step walkthrough; a **?** button replays it anytime ("maybe they forgot").
- **Keyboard-playable board** — arrow keys roam the grid, Enter picks; reduced-motion honored throughout; every color paired with its coordinate label.
- **Scoring that rewards good clues** — exact hits by round, card-square partial credit, describer bonuses.

![The table mid-round](docs/screenshots/guessing.png)

## Tech

- **Next.js 16** (App Router, TypeScript, Tailwind v4) — landing page and game in one deployable app.
- **Realtime transport, two flavors behind one tiny API** (`src/lib/room-channel.ts`):
  - **BroadcastChannel** (default, zero config) — links tabs of one browser; the fastest way to play-test.
  - **Supabase Realtime** — cross-device play when `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are set.
- **Host-authoritative state machine** — the room lives in the host's tab and advances on deadlines; the describer privately holds their card and publishes scoring at the reveal. Rooms are ephemeral; no database in v1.
- **Self-verifying** — `src/lib/selfcheck.ts` unit-checks the scoring reducer and board invariants; `scripts/capture.mjs` drives a real 4-player game across headless tabs and screenshots every state.

## Run it locally

```bash
npm install
npm run dev          # http://localhost:3000
```

Open the site in **several tabs** (or several windows) of the same browser: create a room in one, join with the code in the others. That's the whole multiplayer setup for trying it.

For cross-device play with friends, create a free Supabase project, enable Realtime, and add to `.env.local`:

```bash
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
```

### Checks

```bash
npm run lint
npx tsc --noEmit
node --experimental-strip-types --test src/lib/selfcheck.ts   # scoring + board invariants
node scripts/capture.mjs                                       # full 4-player game vs localhost:3000 (needs `npm run build && npm run start`)
```

## Project structure

```
src/lib/board.ts          the fixed 246-color universe (pure formula — same for everyone, forever)
src/lib/game.ts          types, phase machine constants, scoring reducer
src/lib/room-channel.ts  transport: BroadcastChannel ⇄ Supabase Realtime
src/lib/use-room.ts      the room engine: host state machine, nudges, describer duties
src/components/          ColorBoard, PaletteCard, ScoreTrack, Room (lobby + game)
src/app/page.tsx         landing: color-wall hero, demo loop, how-it-plays, FAQ
PRODUCT.md               product truth   ·   DESIGN.md design system
```

![Final scores](docs/screenshots/game-over.png)

## Notes & limits (v1)

- The host's tab is the room — closing it ends the game (a server authority arrives with public matchmaking).
- Honesty is by convention: clients receive all broadcast messages; a determined cheater could read them. Fine for friends, not for prizes.
- Voice chat lives wherever you already have it (call, huddle) — hints are typed, table-talk is yours.

Inspired by the board game *Hues and Cues*; HueHunch is an independent web implementation.

## Contributing

Issues and pull requests are welcome. Please keep changes focused and describe what you changed and how you verified it.

## License

Released under the [MIT License](./LICENSE) © 2026 Farzad Taherzade.
