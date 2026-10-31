"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ColorBoard, type BoardPawn } from "@/components/ColorBoard";
import { PaletteCard } from "@/components/PaletteCard";
import { ScoreTrack } from "@/components/ScoreTrack";
import { boardCells } from "@/lib/board";
import {
  allowedCellsForRound2,
  pawnColor,
  TRACK_LONG,
  TRACK_SHORT,
  type Player,
  type RoomState,
} from "@/lib/game";
import { joinRoom, loadIdentity, useRoom, type Identity } from "@/lib/use-room";

export function Room({ code }: { code: string }) {
  const [mounted, setMounted] = useState(false);
  const [me, setMe] = useState<Identity | null>(null);
  const [coachOpen, setCoachOpen] = useState(false);

  useEffect(() => {
    // sessionStorage/localStorage only exist after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
    const id = loadIdentity();
    setMe(id && id.code === code.toUpperCase() ? id : null);
    if (!localStorage.getItem("huehunch:coached")) setCoachOpen(true);
  }, [code]);

  useEffect(() => {
    if (coachOpen) localStorage.setItem("huehunch:coached", "1");
  }, [coachOpen]);

  if (!mounted) {
    return (
      <Centered>
        <p className="text-mute">Opening the room…</p>
      </Centered>
    );
  }

  if (!me) {
    return (
      <>
        <JoinGate code={code} onJoin={() => setMe(loadIdentity())} />
        <Coach open={coachOpen} onClose={() => setCoachOpen(false)} />
      </>
    );
  }

  return (
    <>
      <RoomInner key={me.id} code={code} onIdentityLost={() => setMe(null)} onHelp={() => setCoachOpen(true)} />
      <Coach open={coachOpen} onClose={() => setCoachOpen(false)} />
    </>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <main className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">{children}</main>;
}

/* ------------------------------- join gate -------------------------------- */

function JoinGate({ code, onJoin }: { code: string; onJoin: () => void }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const join = () => {
    const n = name.trim();
    if (!n) {
      setError("Add your name first — your opponents need someone to beat.");
      return;
    }
    sessionStorage.setItem("huehunch:name", n);
    joinRoom(code.toUpperCase(), n);
    onJoin();
  };

  return (
    <Centered>
      <p className="text-mute">You&apos;ve been invited to a HueHunch table</p>
      <h1 className="mt-2 font-display text-5xl tracking-[0.15em]">{code.toUpperCase()}</h1>
      <div className="mt-8 w-full max-w-xs rounded-2xl border border-line bg-panel p-5 text-left">
        <label htmlFor="join-name" className="text-sm font-medium">
          Your name
        </label>
        <input
          id="join-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && join()}
          maxLength={14}
          autoFocus
          placeholder="Shrek fan #1"
          className="mt-1.5 w-full rounded-lg border border-line bg-ink px-3 py-2.5 outline-none placeholder:text-mute/60 focus:border-accent"
        />
        {error && (
          <p className="mt-2 text-sm text-punch" role="alert">
            {error}
          </p>
        )}
        <button
          onClick={join}
          className="mt-4 w-full rounded-lg bg-accent px-4 py-2.5 font-semibold text-ink transition-transform duration-150 [transition-timing-function:var(--ease-out)] hover:scale-[1.02] active:scale-[0.98]"
        >
          Join the table
        </button>
      </div>
      <button onClick={() => router.push("/")} className="mt-6 text-sm text-mute transition-colors hover:text-chalk">
        ← Not your table
      </button>
    </Centered>
  );
}

/* --------------------------------- coach ---------------------------------- */

const COACH_STEPS = [
  {
    title: "The card",
    body: "Each turn the describer secretly draws a 2×2 card of four colors from the wall. The bottom-right one is the target — nobody else sees it.",
  },
  {
    title: "The word",
    body: "The describer gives ONE object word per round — “pool”, “Shrek”, “moss”. Two rounds per turn, two words total. No color names, no letters.",
  },
  {
    title: "Hunt & lock",
    body: "Round 1: click any cell, then Lock. Round 2: one new word — but your pawn may only slide up or down the SAME column. Locks stay until the whole table has moved.",
  },
  {
    title: "The track",
    body: "Exact hits slide your pawn along the top track toward FINISH — 3 points in round 1, 2 in round 2, the card's other colors score 1, and the describer earns +1 per hit. First pawn to the end wins.",
  },
];

function Coach({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [step, setStep] = useState(0);
  if (!open) return null;
  const s = COACH_STEPS[step];
  const last = step === COACH_STEPS.length - 1;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/85 p-4 sm:items-center">
      <div
        className="w-full max-w-sm rounded-2xl border border-accent/40 bg-panel p-6"
        style={{ animation: "rise-in 200ms var(--ease-out)" }}
        role="dialog"
        aria-label="How to play"
      >
        <p className="text-xs text-mute tabular">
          {step + 1} / {COACH_STEPS.length}
        </p>
        <h2 className="mt-1 font-display text-2xl tracking-tight">{s.title}</h2>
        <p className="mt-3 text-sm leading-relaxed text-chalk/85">{s.body}</p>
        <div className="mt-5 flex gap-2">
          {!last && (
            <button
              onClick={onClose}
              className="rounded-lg border border-line px-4 py-2.5 text-sm font-semibold text-mute transition-colors hover:text-chalk"
            >
              Skip
            </button>
          )}
          <button
            onClick={() => (last ? onClose() : setStep(step + 1))}
            className="flex-1 rounded-lg bg-accent px-4 py-2.5 font-semibold text-ink transition-transform duration-150 [transition-timing-function:var(--ease-out)] hover:scale-[1.02] active:scale-[0.98]"
          >
            {last ? "Got it — let's play" : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------- lobby ---------------------------------- */

function Lobby({
  room,
  state,
  onHelp,
}: {
  room: ReturnType<typeof useRoom>;
  state: RoomState;
  onHelp: () => void;
}) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);

  const share = async () => {
    const url = `${location.origin}/room/${state.code}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "HueHunch — join my table", url });
        return;
      } catch {
        // user dismissed the share sheet — fall through to clipboard
      }
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-6 py-6">
      <header className="flex items-center justify-between">
        <button onClick={() => { room.leave(); router.push("/"); }} className="text-sm text-mute transition-colors hover:text-chalk">
          ← Leave
        </button>
        <div className="flex items-center gap-3">
          <button
            onClick={onHelp}
            aria-label="How to play"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-line text-sm font-semibold text-mute transition-colors hover:border-accent hover:text-accent"
          >
            ?
          </button>
          <span className="text-sm text-mute">lobby</span>
        </div>
      </header>

      <div className="mt-8 text-center sm:mt-12">
        <p className="text-mute">Share this invite — friends open the link and name themselves</p>
        <div className="mt-2 font-display text-5xl tracking-[0.2em] sm:text-6xl">{state.code}</div>
        <button
          onClick={share}
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-accent px-6 py-3 font-semibold text-ink transition-transform duration-150 [transition-timing-function:var(--ease-out)] hover:scale-[1.02] active:scale-[0.98]"
        >
          <svg viewBox="0 0 16 16" className="h-4 w-4" aria-hidden>
            <path
              d="M8 10V2m0 0L5 5m3-3l3 3M3 9v3.5A1.5 1.5 0 0 0 4.5 14h7a1.5 1.5 0 0 0 1.5-1.5V9"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </svg>
          Share invite link
        </button>
        <p className="mt-2 h-5 text-sm text-accent" role="status">
          {copied ? "link copied — send it to your table" : ""}
        </p>
      </div>

      <ul className="mt-6 divide-y divide-line rounded-2xl border border-line bg-panel sm:mt-10">
        {state.players.map((p, i) => (
          <li key={p.id} className="flex items-center gap-3 px-5 py-3">
            <span className="h-3.5 w-3.5 rounded-full border border-white/80" style={{ background: pawnColor(i) }} />
            <span className="font-medium">{p.name}</span>
            {p.id === state.hostId && <span className="rounded-md bg-raise px-2 py-0.5 text-xs text-mute">host</span>}
            {!p.connected && <span className="text-xs text-punch">left</span>}
          </li>
        ))}
      </ul>

      <div className="mt-6 flex flex-col items-center gap-4">
        {room.isHost ? (
          <>
            <fieldset className="flex flex-wrap items-center justify-center gap-3 text-sm">
              <legend className="sr-only">Track length</legend>
              <span className="text-mute">Track:</span>
              <button
                onClick={() => room.setLaps(TRACK_SHORT)}
                aria-pressed={state.trackLength === TRACK_SHORT}
                className={`rounded-lg px-3.5 py-1.5 font-semibold transition-colors duration-150 ${
                  state.trackLength === TRACK_SHORT ? "bg-accent text-ink" : "border border-line text-mute hover:text-chalk"
                }`}
              >
                Short · 15
              </button>
              <button
                onClick={() => room.setLaps(TRACK_LONG)}
                aria-pressed={state.trackLength === TRACK_LONG}
                className={`rounded-lg px-3.5 py-1.5 font-semibold transition-colors duration-150 ${
                  state.trackLength === TRACK_LONG ? "bg-accent text-ink" : "border border-line text-mute hover:text-chalk"
                }`}
              >
                Long · 30
              </button>
              <span className="text-mute">— first pawn to FINISH wins</span>
            </fieldset>
            <button
              onClick={room.startGame}
              disabled={state.players.length < 3}
              className="w-full max-w-xs rounded-xl bg-accent px-6 py-3.5 font-display text-lg text-ink transition-transform duration-150 [transition-timing-function:var(--ease-out)] enabled:hover:scale-[1.02] enabled:active:scale-[0.98] disabled:bg-raise disabled:text-mute"
            >
              Start the game
            </button>
            {state.players.length < 3 && (
              <p className="text-sm text-mute">Need at least 3 players — {3 - state.players.length} more to go.</p>
            )}
          </>
        ) : (
          <p className="text-mute">Waiting for the host to start…</p>
        )}
      </div>
    </main>
  );
}

/* ---------------------------------- game ----------------------------------- */

function RoomInner({
  code,
  onIdentityLost,
  onHelp,
}: {
  code: string;
  onIdentityLost: () => void;
  onHelp: () => void;
}) {
  const room = useRoom(code);
  const router = useRouter();

  useEffect(() => {
    if (room.joinError?.startsWith("No seat")) onIdentityLost();
  }, [room.joinError, onIdentityLost]);

  if (room.joinError && !room.joinError.startsWith("No seat")) {
    return (
      <Centered>
        <h1 className="font-display text-3xl tracking-tight">{room.joinError}</h1>
        <button
          onClick={() => router.push("/")}
          className="mt-6 rounded-lg bg-accent px-5 py-2.5 font-semibold text-ink transition-transform duration-150 [transition-timing-function:var(--ease-out)] hover:scale-[1.02] active:scale-[0.98]"
        >
          Back to the front door
        </button>
      </Centered>
    );
  }

  if (!room.state) {
    return (
      <Centered>
        <h1 className="font-display text-4xl tracking-widest">{code.toUpperCase()}</h1>
        <p className="mt-3 text-mute">Knocking on the room&apos;s door…</p>
      </Centered>
    );
  }

  return room.state.phase === "lobby" ? (
    <Lobby room={room} state={room.state} onHelp={onHelp} />
  ) : (
    <Game room={room} state={room.state} onHelp={onHelp} />
  );
}

function Game({ room, state, onHelp }: { room: ReturnType<typeof useRoom>; state: RoomState; onHelp: () => void }) {
  const router = useRouter();
  const [hoverCellLabel, setHoverCell] = useState<string | null>(null);
  const me = state.players.find((p) => p.id === room.meId);
  const myIndex = me ? state.players.indexOf(me) : 0;
  const iAmDescriber = room.describerId === room.meId;
  const describer = state.players.find((p) => p.id === room.describerId);
  const lockedCount = state.guesses.length;
  const guesserCount = state.players.filter((p) => p.connected && p.id !== room.describerId).length;
  const nextDescriber = state.players[(state.turn + 1) % state.players.length];

  const canPick = !iAmDescriber && state.phase === "guessing" && !room.myGuess;

  // Round-2 column lock: after the free first pick, only the same column.
  const allowedCells = useMemo(() => {
    if (!(state.phase === "guessing" && state.round === 2 && canPick)) return undefined;
    const firstPick = state.roundGuesses[0]?.find((g) => g.playerId === room.meId)?.cell;
    return firstPick ? allowedCellsForRound2(firstPick, boardCells.map((c) => c.id)) : undefined;
  }, [state.phase, state.round, state.roundGuesses, room.meId, canPick]);

  const pawns: BoardPawn[] = useMemo(
    () =>
      state.phase === "reveal" || state.phase === "turn-summary"
        ? state.guesses.map((g) => ({
            playerId: g.playerId,
            cell: g.cell,
            playerIndex: Math.max(0, state.players.findIndex((p) => p.id === g.playerId)),
          }))
        : [],
    [state.phase, state.guesses, state.players],
  );

  const highlights = useMemo(
    () =>
      state.phase === "turn-summary" && state.result && !state.result.voided
        ? state.result.card.map((cell, i) => ({ cell, target: i === 3 }))
        : [],
    [state.phase, state.result],
  );

  const pendingPawn =
    state.phase === "guessing" && room.pendingCell && !room.myGuess
      ? { cell: room.pendingCell, playerIndex: myIndex }
      : room.myGuess && state.phase === "guessing"
        ? { cell: room.myGuess, playerIndex: myIndex }
        : null;

  const banner = (() => {
    switch (state.phase) {
      case "turn-intro":
        return `${describer?.name ?? "Someone"} describes — watch for their card`;
      case "hint":
        return iAmDescriber ? `Round ${state.round} of 2 — give them a word` : `${describer?.name} is picking a word…`;
      case "guessing":
        return `Round ${state.round} of 2 — find the color they mean${state.round === 2 ? " (stay in your column)" : ""}`;
      case "reveal":
        return `Round ${state.round} revealed`;
      case "turn-summary":
        return "Judge the card on the board";
      case "game-over":
        return "Final scores";
    }
  })();

  const hintLine =
    state.hints.filter(Boolean).length > 0
      ? state.hints
          .map((h, i) => (h ? `R${i + 1} “${h}”` : null))
          .filter(Boolean)
          .join("  ·  ")
      : "No words yet";

  const dimmed = state.phase === "turn-intro" || state.phase === "game-over";

  return (
    <main className="flex min-h-dvh flex-col pb-20 lg:mx-auto lg:max-w-[1720px] lg:px-6 lg:pb-6">
      <header className="flex items-center justify-between gap-3 px-3 pt-3 lg:px-0">
        <div className="flex items-baseline gap-2">
          <span className="font-display text-base tracking-tight lg:text-lg">HueHunch</span>
          <span className="text-xs text-mute tabular lg:text-sm">{state.code}</span>
        </div>
        <p className="hidden text-center text-sm font-medium text-chalk/90 lg:block" aria-live="polite">
          {banner}
        </p>
        <div className="flex items-center gap-3">
          <Timer deadline={state.deadline} />
          <button
            onClick={onHelp}
            aria-label="How to play"
            className="flex h-7 w-7 items-center justify-center rounded-full border border-line text-xs font-semibold text-mute transition-colors hover:border-accent hover:text-accent"
          >
            ?
          </button>
          <button onClick={() => { room.leave(); router.push("/"); }} className="text-sm text-mute transition-colors hover:text-chalk">
            Leave
          </button>
        </div>
      </header>
      <p className="px-3 pt-1 text-center text-xs text-mute lg:hidden" aria-live="polite">
        {banner}
      </p>

      {/* phone: players as chips */}
      <div className="flex gap-2 overflow-x-auto px-3 py-2 lg:hidden">
        {state.players.map((p, i) => (
          <span
            key={p.id}
            className={`flex shrink-0 items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-xs ${
              p.id === room.describerId ? "bg-raise" : ""
            } ${p.connected ? "" : "opacity-40"}`}
          >
            <span className="h-2 w-2 rounded-full border border-white/80" style={{ background: pawnColor(i) }} />
            <span className="max-w-20 truncate">{p.name}</span>
            <span className="tabular font-semibold">{p.score}</span>
          </span>
        ))}
      </div>
      {/* phone: hint line */}
      <p className="truncate px-3 text-sm text-chalk/85 lg:hidden" aria-live="polite">
        {hintLine}
      </p>

      <div className="grid flex-1 gap-4 lg:grid-cols-[200px_minmax(0,1fr)_280px] lg:pt-4">
        <PlayersRail state={state} describerId={room.describerId} lockedIds={state.guesses.map((g) => g.playerId)} className="hidden lg:block" />

        <section className="flex min-w-0 flex-col justify-center gap-2 px-2 lg:gap-3 lg:px-0">
          <ScoreTrack players={state.players} trackLength={state.trackLength} className="px-1 pt-1" />
          <div className="relative lg:rounded-2xl lg:border lg:border-line lg:bg-panel lg:p-3">
            <div className="hidden items-center justify-between px-1 pb-2 text-xs text-mute lg:flex">
              <span className="tabular">
                lap {state.lap} · round {state.round}/2
              </span>
              <span className="h-4 tabular">{hoverCellLabel ?? " "}</span>
            </div>
            <div className={dimmed ? "opacity-50 transition-opacity duration-200" : "transition-opacity duration-200"}>
              <ColorBoard
                interactive={canPick}
                pawns={pawns}
                pendingCell={room.pendingCell}
                pendingPawn={pendingPawn}
                allowedCells={allowedCells}
                highlights={highlights}
                onPick={room.setPendingCell}
                onHoverCell={setHoverCell}
                className="w-full"
              />
            </div>
          </div>
          <div className="hidden lg:block">
            <ActionBar room={room} state={state} iAmDescriber={iAmDescriber} lockedCount={lockedCount} guesserCount={guesserCount} />
          </div>
        </section>

        <HintPanel room={room} state={state} className="hidden lg:flex" />
      </div>

      {/* phone: sticky thumb-zone action bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-panel px-3 pt-2 pb-[max(10px,env(safe-area-inset-bottom))] lg:hidden">
        <PhoneActionBar room={room} state={state} iAmDescriber={iAmDescriber} lockedCount={lockedCount} guesserCount={guesserCount} nextDescriber={nextDescriber} />
      </div>

      {state.phase === "game-over" && <GameOver room={room} state={state} />}
    </main>
  );
}

function Timer({ deadline }: { deadline: number | null }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (deadline == null) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [deadline]);
  if (deadline == null) return <span className="tabular w-12 text-right text-mute">—</span>;
  const left = Math.max(0, Math.ceil((deadline - now) / 1000));
  return (
    <span
      className={`tabular w-12 text-right font-semibold ${left <= 10 ? "text-punch" : "text-chalk"}`}
      role="timer"
      aria-label={`${left} seconds left`}
    >
      0:{String(left).padStart(2, "0")}
    </span>
  );
}

function PlayersRail({
  state,
  describerId,
  lockedIds,
  className,
}: {
  state: RoomState;
  describerId: string | null;
  lockedIds: string[];
  className?: string;
}) {
  const sorted = [...state.players].sort((a, b) => b.score - a.score);
  const turnActive = ["turn-intro", "hint", "guessing", "reveal"].includes(state.phase);
  return (
    <aside className={`rounded-2xl border border-line bg-panel p-3 ${className ?? ""}`}>
      <ul className="flex flex-col">
        {sorted.map((p) => (
          <li
            key={p.id}
            className={`flex items-center gap-2.5 rounded-xl px-2.5 py-2 ${p.connected ? "" : "opacity-40"} ${
              turnActive && p.id === describerId ? "bg-raise" : ""
            }`}
          >
            <span className="h-3 w-3 shrink-0 rounded-full border border-white/80" style={{ background: pawnColor(state.players.indexOf(p)) }} />
            <span className="min-w-0 flex-1 truncate text-sm font-medium">
              {p.name}
              {turnActive && p.id === describerId && <span className="ml-1.5 text-xs text-accent">{" describes"}</span>}
              {turnActive && lockedIds.includes(p.id) && p.id !== describerId && (
                <span className="ml-1.5 text-xs text-mute">{" locked"}</span>
              )}
            </span>
            <span className="tabular text-sm font-semibold">{p.score}</span>
          </li>
        ))}
      </ul>
    </aside>
  );
}

function ActionBar({
  room,
  state,
  iAmDescriber,
  lockedCount,
  guesserCount,
}: {
  room: ReturnType<typeof useRoom>;
  state: RoomState;
  iAmDescriber: boolean;
  lockedCount: number;
  guesserCount: number;
}) {
  const [text, setText] = useState("");
  const describer = state.players.find((p) => p.id === room.describerId);

  if (state.phase === "hint") {
    if (iAmDescriber) {
      const send = () => {
        if (!text.trim()) return;
        room.sendHint(text);
        setText("");
      };
      return (
        <div className="flex gap-2">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && send()}
            maxLength={40}
            placeholder={`One word for round ${state.round} — an object, a character…`}
            aria-label="Your hint"
            className="min-w-0 flex-1 rounded-xl border border-line bg-ink px-4 py-3 outline-none placeholder:text-mute/60 focus:border-accent"
          />
          <button
            onClick={send}
            disabled={!text.trim()}
            className="rounded-xl bg-accent px-6 font-semibold text-ink transition-transform duration-150 [transition-timing-function:var(--ease-out)] enabled:hover:scale-[1.02] enabled:active:scale-[0.98] disabled:bg-raise disabled:text-mute"
          >
            Send hint
          </button>
        </div>
      );
    }
    return <Waiting>{describer?.name} is thinking of a word…</Waiting>;
  }

  if (state.phase === "guessing") {
    if (iAmDescriber) {
      return <Waiting>Waiting for guesses — {lockedCount}/{guesserCount} locked</Waiting>;
    }
    if (room.myGuess) {
      return <Waiting>Locked. Waiting for the table — {lockedCount}/{guesserCount}</Waiting>;
    }
    return (
      <button
        onClick={room.lockGuess}
        disabled={!room.pendingCell}
        className="w-full rounded-xl bg-accent px-6 py-3.5 font-display text-lg text-ink transition-transform duration-150 [transition-timing-function:var(--ease-out)] enabled:hover:scale-[1.02] enabled:active:scale-[0.98] disabled:bg-raise disabled:text-mute"
      >
        {room.pendingCell ? "Lock my guess" : "Pick a cell on the board"}
      </button>
    );
  }

  if (state.phase === "reveal") {
    return <Waiting>Pawns are on the table — next word incoming…</Waiting>;
  }
  return null;
}

function Waiting({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-center rounded-xl border border-line bg-panel px-4 py-3 text-sm text-mute">
      {children}
    </div>
  );
}

function PhoneActionBar({
  room,
  state,
  iAmDescriber,
  lockedCount,
  guesserCount,
  nextDescriber,
}: {
  room: ReturnType<typeof useRoom>;
  state: RoomState;
  iAmDescriber: boolean;
  lockedCount: number;
  guesserCount: number;
  nextDescriber: Player | undefined;
}) {
  const [text, setText] = useState("");
  const describer = state.players.find((p) => p.id === room.describerId);

  if (state.phase === "hint" && iAmDescriber) {
    const send = () => {
      if (!text.trim()) return;
      room.sendHint(text);
      setText("");
    };
    return (
      <div className="flex items-center gap-2">
        {room.card && (
          <div className="w-14 shrink-0" aria-label="Your secret card">
            <PaletteCard card={room.card} revealTarget compact />
          </div>
        )}
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          maxLength={40}
          placeholder={`Round ${state.round} — one word…`}
          aria-label="Your hint"
          className="min-w-0 flex-1 rounded-xl border border-line bg-ink px-3 py-3 outline-none placeholder:text-mute/60 focus:border-accent"
        />
        <button
          onClick={send}
          disabled={!text.trim()}
          className="shrink-0 rounded-xl bg-accent px-5 py-3 font-semibold text-ink disabled:bg-raise disabled:text-mute"
        >
          Send
        </button>
      </div>
    );
  }

  if (state.phase === "guessing" && !iAmDescriber) {
    if (room.myGuess) {
      return (
        <Waiting>
          Locked — {lockedCount}/{guesserCount}
        </Waiting>
      );
    }
    return (
      <button
        onClick={room.lockGuess}
        disabled={!room.pendingCell}
        className="w-full rounded-xl bg-accent px-6 py-3.5 font-display text-lg text-ink transition-transform duration-150 [transition-timing-function:var(--ease-out)] enabled:active:scale-[0.98] disabled:bg-raise disabled:text-mute"
      >
        {room.pendingCell ? "Lock my guess" : "Pick a cell on the board"}
      </button>
    );
  }

  if (state.phase === "turn-summary") {
    return (
      <div className="flex items-center gap-3">
        <p className="min-w-0 flex-1 truncate text-sm text-mute">
          {state.result?.voided
            ? `Turn voided — ${state.result.voided}`
            : state.result
              ? "Judge the card on the board"
              : "Waiting for the reveal…"}
          {nextDescriber && ` · next: ${nextDescriber.name}`}
        </p>
        {room.isHost && (
          <button onClick={room.skipPause} className="shrink-0 rounded-xl bg-accent px-5 py-2.5 font-semibold text-ink">
            Continue
          </button>
        )}
      </div>
    );
  }

  const waiting =
    state.phase === "hint"
      ? `${describer?.name} is picking a word…`
      : state.phase === "guessing"
        ? `Waiting for guesses — ${lockedCount}/${guesserCount}`
        : state.phase === "reveal"
          ? "Pawns are on the table — next word incoming…"
          : "";
  if (!waiting) return null;
  return <Waiting>{waiting}</Waiting>;
}

function HintPanel({ room, state, className }: { room: ReturnType<typeof useRoom>; state: RoomState; className?: string }) {
  const iAmDescriber = room.describerId === room.meId;
  const hints = state.hints.filter(Boolean) as string[];
  const nameOf = (id: string) => state.players.find((p) => p.id === id)?.name ?? "?";
  const nextDescriber = state.players[(state.turn + 1) % state.players.length];

  return (
    <aside className={`flex-col gap-4 ${className ?? ""}`}>
      <div className="rounded-2xl border border-line bg-panel p-4">
        <h2 className="text-sm font-semibold">{iAmDescriber ? "Your card" : "The word so far"}</h2>
        {iAmDescriber && room.card ? (
          <>
            <p className="mb-3 mt-1 text-xs text-mute">Describe the target cell — bottom right.</p>
            <PaletteCard card={room.card} revealTarget />
          </>
        ) : hints.length > 0 ? (
          <ul className="mt-3 space-y-2">
            {hints.map((h, i) => (
              <li key={i} className="flex items-baseline gap-2.5" style={{ animation: "rise-in 200ms var(--ease-out)" }}>
                <span className="w-6 shrink-0 text-xs text-mute tabular">R{i + 1}</span>
                <span className="font-display text-xl tracking-tight">&ldquo;{h}&rdquo;</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-mute">
            {state.phase === "lobby" ? "The game hasn't started yet." : "No words yet — the describer is drawing their card."}
          </p>
        )}
      </div>

      {state.phase === "turn-summary" && (
        <div className="rounded-2xl border border-accent/40 bg-panel p-4" style={{ animation: "rise-in 250ms var(--ease-out)" }}>
          {state.result?.voided ? (
            <p className="text-sm text-mute">Turn voided — {state.result.voided}.</p>
          ) : state.result ? (
            <>
              <h2 className="text-sm font-semibold">The answer was {state.result.target}</h2>
              <div className="mt-3 w-40">
                <PaletteCard card={state.result.card} revealTarget />
              </div>
              <ul className="mt-4 space-y-1.5 text-sm">
                {state.result.lines.length === 0 && <li className="text-mute">Nobody landed on the card.</li>}
                {state.result.lines.map((l, i) => (
                  <li key={i} className="flex justify-between gap-3">
                    <span>
                      {nameOf(l.playerId)} <span className="text-mute">— {l.label}</span>
                    </span>
                    <span className="tabular font-semibold text-accent">+{l.points}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-xs text-mute">
                Next up: {nextDescriber?.name} describes — the pause auto-continues
                {room.isHost ? ", or press Continue" : ""}.
              </p>
              {room.isHost && (
                <button
                  onClick={room.skipPause}
                  className="mt-2 w-full rounded-xl bg-accent px-5 py-2.5 font-semibold text-ink transition-transform duration-150 [transition-timing-function:var(--ease-out)] hover:scale-[1.02] active:scale-[0.98]"
                >
                  Continue
                </button>
              )}
            </>
          ) : (
            <p className="text-sm text-mute">Waiting for the describer to reveal…</p>
          )}
        </div>
      )}

      {state.phase === "turn-intro" && (
        <div className="rounded-2xl border border-accent/40 bg-panel p-6 text-center" style={{ animation: "rise-in 250ms var(--ease-out)" }}>
          <p className="font-display text-2xl tracking-tight">{nameOf(room.describerId ?? "")} describes</p>
          <p className="mt-1 text-sm text-mute">
            {iAmDescriber ? "Your card is drawn — study it before round 1." : "A secret 2×2 card is being drawn…"}
          </p>
        </div>
      )}
    </aside>
  );
}

function GameOver({ room, state }: { room: ReturnType<typeof useRoom>; state: RoomState }) {
  const router = useRouter();
  const ranked = [...state.players].sort((a, b) => b.score - a.score);
  const winner = ranked[0];
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-ink/85 p-4">
      <div
        className="w-full max-w-sm rounded-2xl border border-accent/40 bg-panel p-6"
        style={{ animation: "rise-in 250ms var(--ease-out)" }}
        role="dialog"
        aria-label="Final scores"
      >
        <h2 className="font-display text-2xl tracking-tight">
          {winner && winner.score > 0 ? `${winner.name} wins!` : "Nobody scored — a wall of humble pie."}
        </h2>
        <ol className="mt-4 space-y-1.5 text-sm">
          {ranked.map((p, i) => (
            <li key={p.id} className="flex justify-between gap-3">
              <span>
                <span className="tabular text-mute">{i + 1}.</span> {p.name}
              </span>
              <span className="tabular font-semibold">
                {p.score}
                <span className="text-mute"> / {state.trackLength}</span>
              </span>
            </li>
          ))}
        </ol>
        {room.isHost ? (
          <button
            onClick={room.playAgain}
            className="mt-5 w-full rounded-xl bg-accent px-5 py-3 font-semibold text-ink transition-transform duration-150 [transition-timing-function:var(--ease-out)] hover:scale-[1.02] active:scale-[0.98]"
          >
            Play again
          </button>
        ) : (
          <p className="mt-4 text-sm text-mute">The host can start a rematch.</p>
        )}
        <button
          onClick={() => router.push("/")}
          className="mt-2 w-full rounded-xl border border-line px-5 py-2.5 text-sm font-semibold transition-colors hover:border-accent hover:text-accent"
        >
          Back home
        </button>
      </div>
    </div>
  );
}
