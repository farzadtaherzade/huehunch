// Shared game types, timing constants, and the scoring reducer.

export type Phase =
  | "lobby"
  | "turn-intro"
  | "hint" // describer composing round hint
  | "guessing" // guessers place + lock one move
  | "reveal" // all pawns shown
  | "turn-summary" // card + target revealed, points landed
  | "game-over";

export interface Player {
  id: string;
  name: string;
  score: number;
  connected: boolean;
}

export interface Guess {
  playerId: string;
  cell: string;
}

export interface ScoreLine {
  playerId: string;
  points: number;
  label: string;
}

export interface TurnResult {
  target: string; // cell id, bottom-right of the card
  card: string[]; // 4 cell ids, index 3 is the target
  lines: ScoreLine[];
  voided?: string; // reason the turn scored nothing
}

export interface RoomState {
  code: string;
  hostId: string;
  players: Player[]; // join order; index decides pawn color and turn order
  laps: number; // one lap = every player describes once
  lap: number; // 1-based
  turn: number; // 0-based index into players
  phase: Phase;
  round: 1 | 2 | 3;
  hint: string | null;
  hints: string[]; // per-round hint history for the feed
  deadline: number | null; // epoch ms; clients render countdowns from this
  guesses: Guess[]; // locked guesses for the current round
  roundGuesses: Guess[][]; // per-round history for scoring
  result: TurnResult | null;
}

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 6;
export const HINT_SECONDS = 60;
export const GUESS_SECONDS = 45;
export const INTRO_MS = 4000;
export const REVEAL_MS = 6000;
export const SUMMARY_MS = 9000;
export const PAWN_COLORS = ["#e5484d", "#ffb224", "#46a758", "#0090ff", "#8e4ec6", "#e93d82"];

export function pawnColor(index: number): string {
  return PAWN_COLORS[index % PAWN_COLORS.length];
}

export function describerIdOf(s: RoomState): string | null {
  return s.players[s.turn]?.id ?? null;
}

export function newRoomState(code: string, hostId: string): RoomState {
  return {
    code,
    hostId,
    players: [],
    laps: 1,
    lap: 1,
    turn: 0,
    phase: "lobby",
    round: 1,
    hint: null,
    hints: [],
    deadline: null,
    guesses: [],
    roundGuesses: [],
    result: null,
  };
}

/**
 * Scoring (agreed in the interview, details delegated to us):
 * - first exact hit of the target: 3/2/1 points by round
 * - never hit the target but landed exactly on one of the card's other three colors: 1 point
 * - describer: +1 per player who hit the exact target on their turn
 */
export function scoreTurn(
  card: string[],
  roundGuesses: Guess[][],
  describerId: string | null,
): { lines: ScoreLine[]; target: string } {
  const target = card[3];
  const decoys = new Set(card.slice(0, 3));
  const targetRound = new Map<string, number>();
  const hitDecoy = new Map<string, boolean>();
  roundGuesses.forEach((guesses, i) => {
    for (const g of guesses) {
      if (!targetRound.has(g.playerId) && g.cell === target) targetRound.set(g.playerId, i + 1);
      if (decoys.has(g.cell)) hitDecoy.set(g.playerId, true);
    }
  });
  const lines: ScoreLine[] = [];
  const scoredIds = new Set([...targetRound.keys(), ...hitDecoy.keys()]);
  for (const id of scoredIds) {
    if (targetRound.has(id)) {
      const r = targetRound.get(id)!;
      lines.push({ playerId: id, points: 4 - r, label: `exact hit in round ${r}` });
    } else {
      lines.push({ playerId: id, points: 1, label: "landed on the card" });
    }
  }
  if (describerId && targetRound.size > 0) {
    lines.push({ playerId: describerId, points: targetRound.size, label: "described it home" });
  }
  return { lines, target };
}

export function applyScores(state: RoomState, result: TurnResult): RoomState {
  const players = state.players.map((p) => {
    const line = result.lines.find((l) => l.playerId === p.id);
    return line ? { ...p, score: p.score + line.points } : p;
  });
  return { ...state, players, result };
}
