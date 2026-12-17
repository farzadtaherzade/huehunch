"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ColorBoard, type BoardPawn } from "@/components/ColorBoard";
import { PaletteCard } from "@/components/PaletteCard";
import { ScoreTrack } from "@/components/ScoreTrack";
import { Brand } from "@/components/Brand";
import "./room.css";
import { boardCells, cellById, cellColor } from "@/lib/board";
import {
  allowedCellsForRound2,
  pawnColor,
  TRACK_LONG,
  TRACK_SHORT,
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
    if (id?.code === code.toUpperCase() && !localStorage.getItem("huehunch:coached")) setCoachOpen(true);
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
      <JoinGate code={code} onJoin={() => {
        setMe(loadIdentity());
        setCoachOpen(!localStorage.getItem("huehunch:coached"));
      }} />
    );
  }

  return (
    <>
      <RoomInner key={me.id} code={code} onIdentityLost={() => setMe(null)} onHelp={() => setCoachOpen(true)} />
      {coachOpen && <Coach onClose={() => setCoachOpen(false)} />}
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
      <Brand />
      <h1 className="mt-6 font-display text-2xl">Join room {code.toUpperCase()}</h1>
      <div className="mt-6 w-full max-w-sm rounded-2xl bg-panel p-6 text-left">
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
          placeholder="Your nickname"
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

function Coach({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState(0);

  const s = COACH_STEPS[step];
  const last = step === COACH_STEPS.length - 1;
  return (
    <dialog ref={el => { if (el && !el.open) el.showModal(); }} onCancel={onClose}
      className="m-auto w-[92%] max-w-sm rounded-3xl bg-panel p-6 text-chalk backdrop:bg-black/80" aria-label="How to play">
        <div className="mb-6 flex items-center justify-between">
          <Brand />
          <div className="w-20"><PaletteCard card={["G19","F5","G11","G23"]} revealTarget compact /></div>
        </div>
        <p className="text-sm text-mute tabular">
          {step + 1} / {COACH_STEPS.length}
        </p>
        <h2 className="mt-1 font-display text-2xl tracking-tight">{s.title}</h2>
        <p className="mt-3 leading-relaxed">{s.body}</p>
        <div className="mt-5 flex gap-2">
          {step > 0 && <button className="px-2" onClick={() => setStep(step - 1)}>Back</button>}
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
    </dialog>
  );
}

/* --------------------------------- lobby ---------------------------------- */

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
  const [notice, setNotice] = useState("");

  const share = async () => {
    const url = `${location.origin}/room/${state.code}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "HueHunch — join my table", url });
        return;
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setNotice("Invite link copied");
    } catch {
      setNotice("Copy the room link from your address bar.");
    }
    window.setTimeout(() => setNotice(""), 3000);
  };

  return (
    <main className="lobby">
      <header className="flex items-center justify-between">
        <Brand />
        <div className="flex items-center gap-5">
          <button onClick={onHelp}>How to play</button>
          <button onClick={() => { room.leave(); router.push("/"); }}>Leave</button>
        </div>
      </header>
      <div className="lobby-body">
      <div className="invite">
        <h1 className="font-display text-2xl">Room code</h1>
        <div className="room-code">{Array.from(state.code, (letter, i) => (
          <span key={i} style={{background:cellColor(["G19","F5","G11","G23"][i])}}>{letter}</span>
        ))}</div>
        <p>{room.mode === "broadcast" ? "Open a new tab in this browser for each player." : "Share the code or invite link with your friends."}</p>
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
          {notice}
        </p>
      </div>

      <div className="roster">
      <h2 className="flex justify-between font-display text-xl">Players <span>{state.players.length} / 6</span></h2>
      <ul className="mt-5 grid gap-2" aria-live="polite">
        {state.players.map((p, i) => (
          <li key={p.id} className="flex items-center gap-3 rounded-xl bg-raise p-3">
            <span className="avatar" style={{ background: pawnColor(i) }}>{p.name[0]}</span>
            <span className="truncate font-semibold">{p.name}{p.id === room.meId && " (you)"}</span>
            {p.id === state.hostId && <span className="ml-auto text-accent">Host</span>}
          </li>
        ))}
      </ul>
      <div className="mt-6 flex flex-col items-center gap-4">
        {room.isHost ? (
          <>
            <fieldset className="flex flex-wrap items-center justify-center gap-3 text-sm">
              <legend className="sr-only">Track length</legend>
              <span className="text-mute">Race to</span>
              <button
                onClick={() => room.setLaps(TRACK_SHORT)}
                aria-pressed={state.trackLength === TRACK_SHORT}
                className={`rounded-full px-3.5 py-3 font-semibold transition-colors duration-150 ${
                  state.trackLength === TRACK_SHORT ? "bg-accent text-ink" : "border border-line text-mute hover:text-chalk"
                }`}
              >
                Short · 15
              </button>
              <button
                onClick={() => room.setLaps(TRACK_LONG)}
                aria-pressed={state.trackLength === TRACK_LONG}
                className={`rounded-full px-3.5 py-3 font-semibold transition-colors duration-150 ${
                  state.trackLength === TRACK_LONG ? "bg-accent text-ink" : "border border-line text-mute hover:text-chalk"
                }`}
              >
                Long · 30
              </button>
              <span className="text-mute">points</span>
            </fieldset>
            <button
              onClick={room.startGame}
              disabled={state.players.length < 3}
              className="w-full max-w-xs rounded-xl bg-accent px-6 py-3.5 font-display text-lg text-ink transition-transform duration-150 [transition-timing-function:var(--ease-out)] enabled:hover:scale-[1.02] enabled:active:scale-[0.98] disabled:bg-raise disabled:text-mute"
            >
              Start the game
            </button>
            {state.players.length < 3 && (
              <p className="text-sm text-mute">Waiting for {3 - state.players.length} more {state.players.length === 2 ? "player" : "players"}.</p>
            )}
          </>
        ) : (
          <p className="text-mute">First to {state.trackLength} points wins. Waiting for the host…</p>
        )}
      </div>
      </div>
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

  const judging = state.phase === "turn-summary";
  const revealed = state.phase === "reveal" || judging;
  const first = state.roundGuesses[0]?.find(g => g.playerId === room.meId)?.cell;
  const focus = canPick ? hoverCellLabel ?? room.pendingCell : null;
  const hints = state.hints.filter(Boolean);
  const title = {
    lobby: "Lobby",
    "turn-intro": `${describer?.name} describes`,
    hint: iAmDescriber ? "Your turn, give them a word" : `${describer?.name} is thinking…`,
    guessing: iAmDescriber ? "Watch the guesses come in" : room.myGuess ? "Guess locked" : "Find the color",
    reveal: `Round ${state.round} revealed`,
    "turn-summary": "Judge the card",
    "game-over": "Final scores",
  }[state.phase];
  const visibleCard = judging ? state.result?.card : iAmDescriber ? room.card : null;
  const active = state.players.filter(p => p.connected && p.id !== room.describerId);
  const locked = active.filter(p => state.guesses.some(g => g.playerId === p.id)).length;

  return (
    <main className="game">
      <header className="game-head">
        <Brand />
        <span className="text-mute">{state.code}</span>
        <button className="ml-auto" onClick={onHelp} aria-label="How to play">Help</button>
        <button onClick={() => { room.leave(); router.push("/"); }}>Leave</button>
      </header>
      <div className="game-layout">
        <section className="table">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm text-mute">Lap {state.lap} · Round {state.round} of 2</p>
              <h1 className="mt-1 font-display text-xl tracking-tight sm:text-2xl" aria-live="polite">{title}</h1>
            </div>
            <Timer key={state.deadline} deadline={state.deadline} />
          </div>
          <div className="clue-row" aria-live="polite">
            <div className="min-w-0">
              {hints.length > 0 ? hints.map((word, i) => (
                <span key={i} className={i === hints.length - 1 ? "latest" : "earlier"}>“{word}” </span>
              )) : <span>{iAmDescriber ? "Describe the marked color on your card." : "Watch here for the first clue."}</span>}
              {canPick && allowedCells && first && <p className="text-sm">
                {first.startsWith("S") ? "Stay on the gray strip" : `Stay in column ${first.slice(1)}`} · First pick {first}
              </p>}
              {judging && <p>{state.result?.voided ?? (state.result ? `Target ${state.result.target}` : "Revealing the card…")}</p>}
            </div>
            {visibleCard?.length ? <div className="mobile-card lg:hidden"><PaletteCard card={visibleCard} revealTarget compact /></div> : null}
            {focus && <span className="preview"><i style={{ background: cellColor(focus) }} />{focus}</span>}
          </div>
          <ScoreTrack players={state.players} trackLength={state.trackLength} className="px-2" />
          <ColorBoard
            interactive={canPick}
            pawns={pawns}
            pendingCell={pendingPawn?.cell}
            pendingPawn={pendingPawn}
            allowedCells={allowedCells}
            highlights={highlights}
            onPick={room.setPendingCell}
            onHoverCell={setHoverCell}
            className="w-full"
          />
          <div className="turn-action">
            {state.phase === "hint" && iAmDescriber && <HintInput send={room.sendHint} />}
            {canPick && <PickControls room={room} allowed={allowedCells} />}
            {state.phase === "guessing" && !canPick && (
              <p role="status">{room.myGuess && `Locked on ${room.myGuess} · `}{locked} of {active.length} guesses in</p>
            )}
            {state.phase === "reveal" && <p>{state.round === 1 ? "One more clue. Keep your column." : "Scoring both rounds…"}</p>}
            {judging && state.result && (
              <div className="flex items-center justify-between gap-3">
                <p>Up next · {state.players[(state.turn + 1) % state.players.length]?.name}</p>
                {room.isHost && <button className="confirm" onClick={room.skipPause}>Continue</button>}
              </div>
            )}
          </div>
        </section>

        <aside className="scoreboard">
          <h2 className="font-display text-lg">First to {state.trackLength}</h2>
          <ul>
            {state.players.map((player, index) => {
              const guess = state.guesses.find(g => g.playerId === player.id);
              const line = state.result?.lines.find(l => l.playerId === player.id);
              const describing = player.id === room.describerId;
              return (
                <li key={player.id} className={player.connected ? "" : "opacity-50"}>
                  <span className="avatar" style={{ background: pawnColor(index) }}>{player.name[0]}</span>
                  <span className="min-w-0 flex-1 truncate">
                    {player.name}{player.id === room.meId && " (you)"}
                    <small>{!player.connected ? "Left" : describing ? "Clue giver" :
                      guess ? (revealed ? guess.cell : "Locked") : "Guessing"}</small>
                  </span>
                  {line && <strong title={line.label} className="bonus">+{line.points}</strong>}
                  <b className="tabular">{player.score}</b>
                </li>
              );
            })}
          </ul>
          {!!visibleCard?.length && <div className="mt-5 hidden lg:block">
            <h2 className="mb-3 font-semibold">{judging ? "The answer" : "Your secret card"}</h2>
            <PaletteCard card={visibleCard} revealTarget />
          </div>}
          {judging && state.result && !state.result.voided && (
            <p className="mt-4 text-mute">{state.result.lines.find(line => line.playerId === room.meId)?.label ?? "No points this turn"}</p>
          )}
        </aside>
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
      className={`tabular rounded-full bg-raise px-4 py-2 text-xl font-bold ${left <= 10 ? "text-punch" : "text-chalk"}`}
      role="timer"
      aria-label={`${left} seconds left`}
    >
      {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
    </span>
  );
}

function HintInput({ send }: { send: (text: string) => void }) {
  const [text, setText] = useState("");
  const word = text.trim();
  const multiple = /\s/.test(word);
  return (
    <form onSubmit={event => {
      event.preventDefault();
      if (word && !multiple) send(word);
    }}>
      <div className="flex gap-2">
        <input value={text} onChange={event => setText(event.target.value)} maxLength={40}
          placeholder="One word, like “peach”" aria-label="Your hint" autoComplete="off"
          className="min-w-0 flex-1 rounded-xl bg-raise px-4" />
        <button className="confirm" disabled={!word || multiple}>Send hint</button>
      </div>
      {multiple && <p className="mt-2 text-accent" role="alert">Use just one word.</p>}
    </form>
  );
}

function PickControls({ room, allowed }: { room: ReturnType<typeof useRoom>; allowed?: Set<string> }) {
  const cell = room.pendingCell;
  const row = cell?.[0] ?? "";
  const col = Number(cell?.slice(1));
  const options = [
    ["Left", "←", row + (col - 1)],
    ["Up", "↑", String.fromCharCode(row.charCodeAt(0) - 1) + col],
    ["Down", "↓", String.fromCharCode(row.charCodeAt(0) + 1) + col],
    ["Right", "→", row + (col + 1)],
  ];
  return (
    <div className="pick-controls">
      {cell && <div className="nudge">
        <span className="preview" aria-live="polite"><i style={{ background: cellColor(cell) }} />{cell}</span>
        {options.map(([label, icon, id]) => (
          <button key={label} aria-label={`Move ${label.toLowerCase()}`}
            disabled={!cellById.has(id) || (allowed && !allowed.has(id))}
            onClick={() => room.setPendingCell(id)}>{icon}</button>
        ))}
      </div>}
      <button className="confirm flex-1" onClick={room.lockGuess} disabled={!cell}>
        {cell ? "Lock my guess" : "Pick a cell on the board"}
      </button>
    </div>
  );
}

function GameOver({ room, state }: { room: ReturnType<typeof useRoom>; state: RoomState }) {
  const router = useRouter();
  const ranked = [...state.players].sort((a, b) => b.score - a.score);
  const winners = ranked.filter(p => p.score === ranked[0].score);
  const won = winners.some(p => p.id === room.meId);
  return (
    <dialog ref={el => { if (el && !el.open) el.showModal(); }} onCancel={e => e.preventDefault()} className="m-auto w-[92%] max-w-sm rounded-3xl bg-panel text-chalk backdrop:bg-black/85" aria-label="Final scores">
      <div
        className="w-full max-w-sm rounded-2xl border border-accent/40 bg-panel p-6"
        style={{ animation: "rise-in 250ms var(--ease-out)" }}

      >
        <h2 className="font-display text-2xl tracking-tight">
          {!ranked[0].score ? "Nobody scored" : winners.length > 1 ? "It’s a tie!" : won ? "You win!" : `${ranked[0].name} wins!`}
        </h2>
        <p className="mt-2 text-mute">Final scores{state.result?.target && ` · Last target ${state.result.target}`}</p>
        <ol className="mt-4 space-y-1.5">
          {ranked.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 rounded-xl bg-raise p-3">
              <span>
                <span className="tabular text-mute">{ranked.findIndex(other => p.score === other.score) + 1}.</span> {p.name}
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
          onClick={() => { room.leave(); router.push("/"); }}
          className="mt-2 w-full rounded-xl border border-line px-5 py-2.5 text-sm font-semibold transition-colors hover:border-accent hover:text-accent"
        >
          Back home
        </button>
      </div>
    </dialog>
  );
}
