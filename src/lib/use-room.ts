"use client";

// Room engine. The host's client is the authority: it owns the RoomState,
// advances the phase machine on deadlines, and broadcasts roster snapshots.
// The describer privately holds the 2x2 card for their turn and publishes
// scoring results at turn-summary — the card never enters shared state.
// shortcut: rooms die if the host's tab closes, and honesty is by convention
// (clients receive all broadcast messages); upgrade to a server authority when
// public matchmaking arrives.

import { useCallback, useEffect, useRef, useState } from "react";
import { boardCells, cellById, drawCard } from "./board";
import {
  applyScores,
  allowedCellsForRound2,
  describerIdOf,
  GUESS_SECONDS,
  HINT_SECONDS,
  INTRO_MS,
  JUDGE_MS,
  MAX_LAPS,
  MAX_PLAYERS,
  newRoomState,
  raceWinner,
  REVEAL_MS,
  ROUNDS_PER_TURN,
  scoreTurn,
  type RoomState,
  type ScoreLine,
} from "./game";
import { openChannel, newRoomCode, transportMode, type RoomMessage, type Transport } from "./room-channel";

export interface Identity {
  code: string;
  id: string;
  name: string;
  host: boolean;
  laps?: number;
}

const ME_KEY = "huehunch:me";
const hostStateKey = (code: string) => `huehunch:host-state:${code}`;
const hostCardKey = (code: string) => `huehunch:host-card:${code}`;

export function saveIdentity(id: Identity) {
  sessionStorage.setItem(ME_KEY, JSON.stringify(id));
}
export function loadIdentity(): Identity | null {
  const raw = sessionStorage.getItem(ME_KEY);
  return raw ? (JSON.parse(raw) as Identity) : null;
}
export function clearIdentity() {
  sessionStorage.removeItem(ME_KEY);
}

/** Landing-page actions: mint an identity, stash it, navigate to /room/CODE. */
export function createRoom(name: string, trackLength: number): string {
  const code = newRoomCode();
  saveIdentity({ code, id: crypto.randomUUID(), name, host: true, laps: trackLength });
  return code;
}
export function joinRoom(code: string, name: string) {
  saveIdentity({ code, id: crypto.randomUUID(), name, host: false });
}

export interface RoomApi {
  state: RoomState | null;
  meId: string | null;
  isHost: boolean;
  describerId: string | null;
  card: string[] | null; // private to the describer of the current turn
  pendingCell: string | null;
  myGuess: string | null;
  joinError: string | null;
  mode: "supabase" | "broadcast";
  setPendingCell: (cell: string | null) => void;
  setLaps: (trackLength: number) => void;
  skipPause: () => void;
  startGame: () => void;
  playAgain: () => void;
  sendHint: (text: string) => void;
  lockGuess: () => void;
  leave: () => void;
}

export function useRoom(code: string): RoomApi {
  const [state, setState] = useState<RoomState | null>(null);
  const [me, setMe] = useState<Identity | null>(null);
  const [card, setCard] = useState<string[] | null>(null);
  const [pendingCell, setPendingCell] = useState<string | null>(null);
  const [myGuess, setMyGuess] = useState<string | null>(null);
  const [joinError, setJoinError] = useState<string | null>(null);

  const transportRef = useRef<Transport | null>(null);
  const meRef = useRef<Identity | null>(null);
  const hostRef = useRef<RoomState | null>(null);
  const cardRef = useRef<string[] | null>(null);
  const timerRef = useRef<number | null>(null);
  const prevPhaseRef = useRef<string | null>(null);

  // Describer duties run off every state snapshot, host or not: draw the
  // private card when the turn opens, publish results when the summary does.
  const runDescriberDuties = useCallback((next: RoomState) => {
    const meId = meRef.current?.id;
    if (!meId) return;
    if (next.phase === "lobby" || next.phase === "game-over" || describerIdOf(next) !== meId) {
      if (cardRef.current) {
        cardRef.current = null;
        setCard(null);
        sessionStorage.removeItem(hostCardKey(next.code));
      }
      return;
    }
    if (!cardRef.current) {
      const saved = sessionStorage.getItem(hostCardKey(next.code));
      const drawn = saved ? JSON.parse(saved) : drawCard();
      cardRef.current = drawn;
      setCard(drawn);
      sessionStorage.setItem(hostCardKey(next.code), JSON.stringify(drawn));
    }
    if (next.phase === "turn-summary" && !next.result && cardRef.current) {
      const { lines } = scoreTurn(cardRef.current, next.roundGuesses, meId);
      transportRef.current?.publish({ type: "results", playerId: meId, card: cardRef.current, lines });
    }
  }, []);

  const notePhase = useCallback((next: RoomState) => {
    if (prevPhaseRef.current !== next.phase) {
      if (next.phase === "guessing") {
        // One move per round: re-arm every guesser when a new round opens.
        setMyGuess(null);
        setPendingCell(null);
      }
      prevPhaseRef.current = next.phase;
    }
  }, []);

  const publishState = useCallback(
    (next: RoomState) => {
      hostRef.current = next;
      setState(next);
      notePhase(next);
      sessionStorage.setItem(hostStateKey(next.code), JSON.stringify(next));
      transportRef.current?.publish({ type: "roster", state: next });
      runDescriberDuties(next);
    },
    [notePhase, runDescriberDuties],
  );

  const advanceTurn = useCallback(
    (s: RoomState) => {
      let { turn, lap } = s;
      turn += 1;
      if (turn >= s.players.length) {
        turn = 0;
        lap += 1;
      }
      if (lap > MAX_LAPS) {
        publishState({ ...s, turn, lap, phase: "game-over", deadline: null, hint: null, guesses: [], roundGuesses: [], result: null });
        return;
      }
      const nextDescriber = s.players[turn];
      const base: RoomState = { ...s, turn, lap, phase: "turn-intro", round: 1, hint: null, hints: [], guesses: [], roundGuesses: [], result: null, deadline: Date.now() + INTRO_MS };
      if (!nextDescriber?.connected) {
        publishState({ ...base, phase: "turn-summary", deadline: Date.now() + 3500, result: { target: "", card: [], lines: [], voided: `${nextDescriber?.name ?? "player"} left the room` } });
      } else {
        publishState(base);
      }
    },
    [publishState],
  );

  const hostTick = useCallback(() => {
    const cur = hostRef.current;
    if (!cur || cur.deadline == null) return;
    switch (cur.phase) {
      case "turn-intro":
        publishState({ ...cur, phase: "hint", round: 1, hint: null, guesses: [], roundGuesses: [], deadline: Date.now() + HINT_SECONDS * 1000 });
        break;
      case "hint": // describer never sent a hint
        publishState({ ...cur, phase: "turn-summary", deadline: Date.now() + 3500, result: { target: "", card: [], lines: [], voided: "no hint was given" } });
        break;
      case "guessing":
        publishState({ ...cur, phase: "reveal", deadline: Date.now() + REVEAL_MS });
        break;
      case "reveal":
        if (cur.round < ROUNDS_PER_TURN) {
          publishState({ ...cur, phase: "hint", round: (cur.round + 1) as 1 | 2, hint: null, guesses: [], deadline: Date.now() + HINT_SECONDS * 1000 });
        } else {
          publishState({ ...cur, phase: "turn-summary", deadline: Date.now() + JUDGE_MS + 4000 });
        }
        break;
      case "turn-summary":
        advanceTurn(cur);
        break;
      default:
        break;
    }
  }, [advanceTurn, publishState]);

  const schedule = useCallback(
    (s: RoomState) => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      if (s.deadline == null) return;
      const wait = Math.max(0, s.deadline - Date.now()) + 250;
      timerRef.current = window.setTimeout(hostTick, wait);
    },
    [hostTick],
  );

  useEffect(() => {
    const me = loadIdentity();
    if (!me || me.code !== code) {
      // Identity lives in sessionStorage, which only exists after hydration.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setJoinError("No seat in this room — go back and create or join one.");
      return;
    }
    meRef.current = me;
    // Mirror into state so the render below can read it without touching refs.
    setMe(me);
    let closed = false;
    let gotRoster = false;
    let t: Transport | null = null;

    const send = (msg: RoomMessage) => t?.publish(msg);

    const onMessage = (msg: RoomMessage) => {
      if (closed) return;
      if (meRef.current?.host) {
        const s = hostRef.current;
        if (!s) return;
        switch (msg.type) {
          case "hello": {
            if (msg.id === s.hostId) return;
            const existing = s.players.find((p) => p.id === msg.id);
            if (existing) {
              if (!existing.connected) {
                publishState({ ...s, players: s.players.map((p) => (p.id === msg.id ? { ...p, connected: true } : p)) });
              } else {
                send({ type: "roster", state: s });
              }
              return;
            }
            if (s.phase !== "lobby") {
              send({ type: "reject", id: msg.id, reason: "This game is already in progress." });
              return;
            }
            if (s.players.length >= MAX_PLAYERS) {
              send({ type: "reject", id: msg.id, reason: "This room is full (6 max)." });
              return;
            }
            publishState({ ...s, players: [...s.players, { id: msg.id, name: msg.name, score: 0, connected: true }] });
            return;
          }
          case "bye": {
            const p = s.players.find((pl) => pl.id === msg.id);
            if (!p) return;
            if (s.phase === "lobby") {
              publishState({ ...s, players: s.players.filter((pl) => pl.id !== msg.id) });
              return;
            }
            const players = s.players.map((pl) => (pl.id === msg.id ? { ...pl, connected: false } : pl));
            const describerLeft = describerIdOf(s) === msg.id && s.phase !== "turn-summary" && s.phase !== "game-over";
            if (describerLeft) {
              publishState({ ...s, players, phase: "turn-summary", deadline: Date.now() + 3500, result: { target: "", card: [], lines: [], voided: `${p.name} left mid-turn` } });
              return;
            }
            const next = { ...s, players };
            // A departing guesser may complete the round by themselves.
            if (s.phase === "guessing") {
              const expected = next.players.filter((pl) => pl.connected && pl.id !== describerIdOf(next)).length;
              if (next.guesses.length >= expected && expected > 0) {
                publishState({ ...next, phase: "reveal", deadline: Date.now() + REVEAL_MS });
                return;
              }
            }
            publishState(next);
            return;
          }
          case "hint": {
            if (s.phase !== "hint" || msg.playerId !== describerIdOf(s) || msg.round !== s.round) return;
            if (!/^\S{1,40}$/u.test(msg.text)) return;
            const roundGuesses = [...s.roundGuesses];
            roundGuesses[s.round - 1] = [];
            const hints = [...s.hints];
            hints[s.round - 1] = msg.text;
            publishState({ ...s, phase: "guessing", hint: msg.text, hints, guesses: [], roundGuesses, deadline: Date.now() + GUESS_SECONDS * 1000 });
            return;
          }
          case "guess": {
            if (s.phase !== "guessing") return;
            if (msg.playerId === describerIdOf(s)) return;
            if (s.guesses.some((g) => g.playerId === msg.playerId)) return;
            if (!cellById.has(msg.cell) || !s.players.some(p => p.id === msg.playerId && p.connected)) return;
            const first = s.roundGuesses[0]?.find(g => g.playerId === msg.playerId);
            if (s.round === 2 && first && !allowedCellsForRound2(first.cell, boardCells.map(c => c.id)).has(msg.cell)) return;
            const guesses = [...s.guesses, { playerId: msg.playerId, cell: msg.cell }];
            const expected = s.players.filter((p) => p.connected && p.id !== describerIdOf(s)).length;
            const done = expected > 0 && guesses.length >= expected;
            const roundGuesses = [...s.roundGuesses];
            roundGuesses[s.round - 1] = guesses;
            publishState({ ...s, guesses, roundGuesses, phase: done ? "reveal" : "guessing", deadline: done ? Date.now() + REVEAL_MS : s.deadline });
            return;
          }
          case "nudge": {
            // Background-tab throttling can silence the host's own timers;
            // another client's deadline watchdog wakes the machine.
            if (s.deadline != null && msg.at === s.deadline) hostTick();
            return;
          }
          case "results": {
            if (s.phase !== "turn-summary" || s.result || msg.playerId !== describerIdOf(s)) return;
            const scored = applyScores(s, { target: msg.card[3], card: msg.card, lines: msg.lines as ScoreLine[], voided: msg.voided });
            // Race to the end: a pawn reaching the finish ends the game now.
            if (raceWinner(scored)) {
              publishState({ ...scored, phase: "game-over", deadline: null });
              return;
            }
            publishState(scored);
            return;
          }
          default:
            return;
        }
      }
      // Non-host: apply snapshots and react to rejects.
      if (msg.type === "roster") {
        const next = msg.state as RoomState;
        gotRoster = true;
        setState(next);
        notePhase(next);
        runDescriberDuties(next);
        return;
      }
      if (msg.type === "reject" && msg.id === meRef.current?.id) {
        setJoinError(msg.reason);
      }
    };

    openChannel(code, onMessage).then((tr) => {
      if (closed) {
        tr.close();
        return;
      }
      t = tr;
      transportRef.current = tr;

      if (meRef.current!.host) {
        const saved = sessionStorage.getItem(hostStateKey(code));
        const s: RoomState = saved ? (JSON.parse(saved) as RoomState) : newRoomState(code, meRef.current!.id);
        if (!saved) {
          s.players = [{ id: meRef.current!.id, name: meRef.current!.name, score: 0, connected: true }];
          if (meRef.current!.laps) s.trackLength = meRef.current!.laps;
        } else {
          s.players = s.players.map((p) => (p.id === meRef.current!.id ? { ...p, connected: true } : p));
        }
        publishState(s);
      } else {
        send({ type: "hello", id: meRef.current!.id, name: meRef.current!.name });
        window.setTimeout(() => {
          if (!closed && !gotRoster) {
            setJoinError(
              (e) => e ?? "Nobody answered that room code. The host's tab must stay open (without Supabase keys, play happens across tabs of this browser).",
            );
          }
        }, 3000);
      }
    });

    const bye = () => {
      if (meRef.current) send({ type: "bye", id: meRef.current.id });
    };
    window.addEventListener("pagehide", bye);
    return () => {
      closed = true;
      window.removeEventListener("pagehide", bye);
      bye();
      if (timerRef.current) window.clearTimeout(timerRef.current);
      t?.close();
    };
  }, [code, publishState, runDescriberDuties, hostTick, notePhase]);

  // Host: reschedule the phase timer after every state change.
  useEffect(() => {
    if (me?.host && state) schedule(state);
  }, [state, schedule, me]);

  // Non-hosts watch deadlines too: if the host's tab is hidden, browser timer
  // throttling silences it, but channel messages still arrive — a nudge wakes
  // the machine.
  const deadline = state?.deadline ?? null;
  useEffect(() => {
    if (deadline == null || me?.host) return;
    const id = window.setTimeout(
      () => transportRef.current?.publish({ type: "nudge", at: deadline }),
      Math.max(0, deadline - Date.now()) + 2000,
    );
    return () => window.clearTimeout(id);
  }, [deadline, me?.host]);

  const setLaps = useCallback(
    (laps: number) => {
      const s = hostRef.current;
      if (!s || s.phase !== "lobby") return;
      publishState({ ...s, trackLength: laps });
    },
    [publishState],
  );

  /** Host skips the judging pause. */
  const skipPause = useCallback(() => {
    const s = hostRef.current;
    if (!s || s.phase !== "turn-summary") return;
    advanceTurn(s);
  }, [advanceTurn]);

  const startGame = useCallback(() => {
    const s = hostRef.current;
    if (!s || s.phase !== "lobby" || s.players.length < 3) return;
    publishState({ ...s, phase: "turn-intro", lap: 1, turn: 0, round: 1, hint: null, hints: [], guesses: [], roundGuesses: [], result: null, deadline: Date.now() + INTRO_MS });
  }, [publishState]);

  const playAgain = useCallback(() => {
    const s = hostRef.current;
    if (!s || s.phase !== "game-over") return;
    publishState({
      ...s,
      phase: "lobby",
      lap: 1,
      turn: 0,
      round: 1,
      hint: null,
      hints: [],
      guesses: [],
      roundGuesses: [],
      result: null,
      deadline: null,
      players: s.players.filter(p => p.connected).map(p => ({ ...p, score: 0 })),
    });
  }, [publishState]);

  const sendHint = useCallback(
    (text: string) => {
      const id = meRef.current?.id;
      const s = state;
      if (!id || !s || s.phase !== "hint" || describerIdOf(s) !== id) return;
      const trimmed = text.trim().slice(0, 40);
      if (!trimmed || /\s/.test(trimmed)) return;
      transportRef.current?.publish({ type: "hint", playerId: id, round: s.round, text: trimmed });
    },
    [state],
  );

  const lockGuess = useCallback(() => {
    const id = meRef.current?.id;
    const s = state;
    if (!id || !s || s.phase !== "guessing" || !pendingCell) return;
    setMyGuess(pendingCell);
    transportRef.current?.publish({ type: "guess", playerId: id, cell: pendingCell });
  }, [state, pendingCell]);

  const leave = useCallback(() => {
    const id = meRef.current?.id;
    if (id) transportRef.current?.publish({ type: "bye", id });
    clearIdentity();
  }, []);

  return {
    state,
    meId: me?.id ?? null,
    isHost: me?.host ?? false,
    describerId: state ? describerIdOf(state) : null,
    card,
    pendingCell,
    myGuess,
    joinError,
    mode: transportMode(),
    setPendingCell,
    setLaps,
    skipPause,
    startGame,
    playAgain,
    sendHint,
    lockGuess,
    leave,
  };
}
