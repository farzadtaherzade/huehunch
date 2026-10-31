# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Next.js (App Router, TypeScript, Tailwind) — user's explicit choice. Realtime layer: managed service (Supabase Realtime chosen during planning); a zero-config BroadcastChannel transport serves local development and demos when Supabase env keys are absent.

## Users

Casual web players: friends who want a quick party game in the browser, playing a few minutes at a time on desktop or phone. No accounts, no download. One player creates a room and shares a short code; the others join.

## Product Purpose

HueHunch is an online 4-player color-guessing party game (inspired by the board game Hues and Cues). One large color board — the same fixed color universe in every game — is visible to all players. Each turn, the describing player privately draws a 2×2 card of four board colors; the bottom-right color is the secret target. They describe it with object words ("pool", "Shrek") — one new hint per round, three rounds per turn. After each hint every guesser places or moves their pawn once and locks until all guessers have locked; all guesses are revealed each round; all three rounds always play. Success: friends laugh, argue about colors, and finish a full game in about ten minutes.

## Positioning

A party game where words are the only tool and colors are the battlefield: the shared, never-changing board means regular groups learn its geography over time. Instant browser play with room codes — no install, no accounts.

## Operating Context

- Played in one browser tab per player, ideally with voice/chat open elsewhere (built-in text hints only; no voice).
- Room codes are shared by whatever channel friends already use (messaging apps).
- Casual sessions: lunch breaks, calls, small gatherings.

## Capabilities and Constraints

- Rooms of 3–6 players, tuned for 4; join via shared invite link (`/room/CODE` shows an inline name form) or 4-character room code.
- Turn flow: private 2×2 card draw (target = bottom-right cell) → describer types one object-word hint per round, **two rounds per turn** → guessers get exactly one pawn move per round, locked until everyone has locked → reveal → **judging pause** (the card's four cells light up on the big board with the pawns that landed on them; auto-continues after 8s, host can skip) → next describer.
- **Round-2 column lock**: round 1 is a free pick anywhere; round 2 the pawn may only slide within the same column as the round-1 pick (strip picks stay on the strip). Client-enforced (honesty by convention).
- **Score track**: the board's top strip is a race track — pawns advance as players score. Host picks Short (15) or Long (30) spaces; **first pawn to reach FINISH wins instantly**; safety cap ends the game after everyone has described four times (furthest wins).
- Scoring: exact target hit = 3 points in round 1, 2 in round 2; exact hit of one of the card's other three colors = 1 point; describer earns +1 per exact target hit on their turn.
- Hints are typed by the describing player (not system-generated); object words are the expected style.
- Per-phase timers with auto-advance (and a nudge protocol so a hidden host tab cannot stall the room); a describer who leaves voids their turn.
- First-time players get a 4-step coach overlay (skippable, remembered); a "?" button replays it anytime.
- Landing page is the game's front door (hero + create/join), one site with the game.
- Explicitly undecided: public matchmaking (deferred), persistence/leaderboards (deferred), i18n (English only for v1).

## Brand Commitments

- Name: **HueHunch** (confirmed).
- The 2×2 color card is a recurring brand motif on the landing page and in-game.
- Playful party-game voice; short punchy copy.

## Evidence on Hand

- A reference photo of the physical Hues and Cues board (large coordinate-labeled color grid with grayscale strip and pawns) guided the board concept; the product is an original web implementation, not a clone of the board game's content.
- No logos, testimonials, press, or user data exist — none may be fabricated.

## Product Principles

1. The colors are the content: the board, the card, and the pawns carry the visual identity; chrome stays quiet.
2. Nobody waits: turns, locks, and timers must keep all four players moving.
3. Learnable forever: the fixed color universe is a feature — never reshuffle it between sessions.
4. Zero-friction entry: land, create/join with a code, play — no accounts in v1.

## Accessibility & Inclusion

Keyboard-playable board and forms; `prefers-reduced-motion` honored everywhere; readable coordinate labels on the board; color-only information always paired with coordinates or labels (guesses are cells, not shades).
