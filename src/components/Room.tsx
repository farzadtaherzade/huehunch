"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ColorBoard, type BoardPawn } from "@/components/ColorBoard";
import { PaletteCard } from "@/components/PaletteCard";
import { pawnColor, type Player, type RoomState } from "@/lib/game";
import { useRoom } from "@/lib/use-room";

export function Room({ code }: { code: string }) {
  const room = useRoom(code);
  const router = useRouter();

  useEffect(() => {
    if (!room.joinError) return;
    sessionStorage.removeItem("huehunch:me");
  }, [room.joinError]);

  if (room.joinError) {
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
    <Lobby room={room} state={room.state} />
  ) : (
    <Game room={room} state={room.state} />
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <main className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">{children}</main>;
}

/* ---------------------------------- lobby ---------------------------------- */

function Lobby({ room, state }: { room: ReturnType<typeof useRoom>; state: RoomState }) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const copy = () => {
    void navigator.clipboard.writeText(state.code).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    });
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-6 py-10">
      <header className="flex items-center justify-between">
        <button onClick={() => { room.leave(); router.push("/"); }} className="text-sm text-mute transition-colors hover:text-chalk">
          ← Leave
        </button>
        <span className="text-sm text-mute">lobby</span>
      </header>

      <div className="mt-12 text-center">
        <p className="text-mute">Room code — share it with your table</p>
        <button
          onClick={copy}
          aria-label="Copy room code"
          className="mt-2 inline-flex items-center gap-3 font-display text-6xl tracking-[0.2em] transition-transform duration-150 [transition-timing-function:var(--ease-out)] hover:scale-[1.03] sm:text-7xl"
        >
          {state.code}
          <svg viewBox="0 0 16 16" className="h-5 w-5 text-mute" aria-hidden>
            <rect x="5" y="5" width="9" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.5" fill="none" />
            <path d="M11 5V3.5A1.5 1.5 0 0 0 9.5 2h-6A1.5 1.5 0 0 0 2 3.5v6A1.5 1.5 0 0 0 3.5 11H5" stroke="currentColor" strokeWidth="1.5" fill="none" />
          </svg>
        </button>
        <p className="mt-2 h-5 text-sm text-accent" role="status">{copied ? "copied to clipboard" : ""}</p>
      </div>

      <ul className="mt-10 divide-y divide-line rounded-2xl border border-line bg-panel">
        {state.players.map((p, i) => (
          <li key={p.id} className="flex items-center gap-3 px-5 py-3.5">
            <span className="h-3.5 w-3.5 rounded-full border border-white/80" style={{ background: pawnColor(i) }} />
            <span className="font-medium">{p.name}</span>
            {p.id === state.hostId && <span className="rounded-md bg-raise px-2 py-0.5 text-xs text-mute">host</span>}
            {!p.connected && <span className="text-xs text-punch">left</span>}
          </li>
        ))}
      </ul>

      <div className="mt-8 flex flex-col items-center gap-5">
        {room.isHost ? (
          <>
            <fieldset className="flex items-center gap-3 text-sm">
              <legend className="sr-only">Game length</legend>
              <span className="text-mute">Laps:</span>
              {[1, 2, 3].map((n) => (
                <button
                  key={n}
                  onClick={() => room.setLaps(n)}
                  aria-pressed={state.laps === n}
                  className={`rounded-lg px-3.5 py-1.5 font-semibold transition-colors duration-150 ${
                    state.laps === n ? "bg-accent text-ink" : "border border-line text-mute hover:text-chalk"
                  }`}
                >
                  {n}
                </button>
              ))}
              <span className="text-mute">— a lap is everyone describing once</span>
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

function Game({ room, state }: { room: ReturnType<typeof useRoom>; state: RoomState }) {
  const router = useRouter();
  const me = state.players.find((p) => p.id === room.meId);
  const myIndex = me ? state.players.indexOf(me) : 0;
  const iAmDescriber = room.describerId === room.meId;
  const describer = state.players.find((p) => p.id === room.describerId);
  const lockedCount = state.guesses.length;
  const guesserCount = state.players.filter((p) => p.connected && p.id !== room.describerId).length;

  const canPick = !iAmDescriber && state.phase === "guessing" && !room.myGuess;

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
        return iAmDescriber ? `Round ${state.round} of 3 — give them a word` : `${describer?.name} is picking a word…`;
      case "guessing":
        return `Round ${state.round} of 3 — find the color they mean`;
      case "reveal":
        return `Round ${state.round} revealed`;
      case "turn-summary":
        return "The card, revealed";
      case "game-over":
        return "Final scores";
    }
  })();

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[1720px] flex-col px-4 py-5 sm:px-6">
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-baseline gap-3">
          <span className="font-display text-lg tracking-tight">HueHunch</span>
          <span className="text-sm text-mute tabular">{state.code}</span>
        </div>
        <p className="text-center text-sm font-medium text-chalk/90" aria-live="polite">{banner}</p>
        <div className="flex items-center gap-4">
          <Timer deadline={state.deadline} />
          <button onClick={() => { room.leave(); router.push("/"); }} className="text-sm text-mute transition-colors hover:text-chalk">
            Leave
          </button>
        </div>
      </header>

      <div className="mt-5 grid flex-1 gap-5 lg:grid-cols-[200px_minmax(0,1fr)_280px]">
        <PlayersRail state={state} describerId={room.describerId} lockedIds={state.guesses.map((g) => g.playerId)} className="order-3 lg:order-1" />

        <section className="order-1 flex min-w-0 flex-col gap-3 lg:order-2">
          <div className="flex items-center justify-between text-xs text-mute">
            <span className="tabular">
              lap {Math.min(state.lap, state.laps)}/{state.laps} · round {state.round}/3
            </span>
            <span className="tabular h-4" aria-hidden>{/* hover readout lives on the board panel */}</span>
          </div>
          <BoardPanel room={room} state={state} pawns={pawns} pendingPawn={pendingPawn} canPick={canPick} />
          <ActionBar room={room} state={state} iAmDescriber={iAmDescriber} lockedCount={lockedCount} guesserCount={guesserCount} />
        </section>

        <HintPanel room={room} state={state} className="order-2 lg:order-3" />
      </div>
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
  if (deadline == null) return <span className="tabular w-14 text-right text-mute">—</span>;
  const left = Math.max(0, Math.ceil((deadline - now) / 1000));
  return (
    <span className={`tabular w-14 text-right font-semibold ${left <= 10 ? "text-punch" : "text-chalk"}`} role="timer" aria-label={`${left} seconds left`}>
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
      <ul className="flex flex-row gap-2 overflow-x-auto lg:flex-col lg:overflow-visible">
        {sorted.map((p) => (
          <PlayerRow
            key={p.id}
            player={p}
            index={state.players.indexOf(p)}
            isDescriber={turnActive && p.id === describerId}
            locked={turnActive && lockedIds.includes(p.id)}
          />
        ))}
      </ul>
    </aside>
  );
}

function PlayerRow({
  player,
  index,
  isDescriber,
  locked,
}: {
  player: Player;
  index: number;
  isDescriber: boolean;
  locked: boolean;
}) {
  return (
    <li
      className={`flex min-w-32 items-center gap-2.5 rounded-xl px-2.5 py-2 lg:min-w-0 ${player.connected ? "" : "opacity-40"} ${
        isDescriber ? "bg-raise" : ""
      }`}
    >
      <span className="h-3 w-3 shrink-0 rounded-full border border-white/80" style={{ background: pawnColor(index) }} />
      <span className="min-w-0 flex-1 truncate text-sm font-medium">
        {player.name}
        {isDescriber && <span className="ml-1.5 text-xs text-accent">{" describes"}</span>}
        {locked && !isDescriber && <span className="ml-1.5 text-xs text-mute">{" locked"}</span>}
      </span>
      <span className="tabular text-sm font-semibold">{player.score}</span>
    </li>
  );
}

function BoardPanel({
  room,
  state,
  pawns,
  pendingPawn,
  canPick,
}: {
  room: ReturnType<typeof useRoom>;
  state: RoomState;
  pawns: BoardPawn[];
  pendingPawn: { cell: string; playerIndex: number } | null;
  canPick: boolean;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const dimmed = state.phase === "turn-intro" || state.phase === "turn-summary" || state.phase === "game-over";
  return (
    <div className="relative rounded-2xl border border-line bg-panel p-3">
      <div className="flex items-center justify-between px-1 pb-2 text-xs text-mute">
        <span className="h-4" aria-hidden />
        <span className="tabular h-4">{hover ?? " "}</span>
      </div>
      <div className={dimmed ? "opacity-50 transition-opacity duration-200" : "transition-opacity duration-200"}>
        <ColorBoard
          interactive={canPick}
          pawns={pawns}
          pendingCell={room.pendingCell}
          pendingPawn={pendingPawn}
          onPick={room.setPendingCell}
          onHoverCell={setHover}
          className="w-full"
        />
      </div>
    </div>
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
            autoFocus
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
        className="rounded-xl bg-accent px-6 py-3.5 font-display text-lg text-ink transition-transform duration-150 [transition-timing-function:var(--ease-out)] enabled:hover:scale-[1.02] enabled:active:scale-[0.98] disabled:bg-raise disabled:text-mute"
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
    <div className="flex items-center justify-center rounded-xl border border-line bg-panel px-4 py-3.5 text-sm text-mute">
      {children}
    </div>
  );
}

function HintPanel({ room, state, className }: { room: ReturnType<typeof useRoom>; state: RoomState; className?: string }) {
  const iAmDescriber = room.describerId === room.meId;
  const hints = state.hints.filter(Boolean) as string[];
  const nameOf = (id: string) => state.players.find((p) => p.id === id)?.name ?? "?";

  return (
    <aside className={`flex flex-col gap-4 ${className ?? ""}`}>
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

      {state.phase === "turn-summary" && state.result && (
        <div className="rounded-2xl border border-line bg-panel p-4" style={{ animation: "rise-in 250ms var(--ease-out)" }}>
          {state.result.voided ? (
            <p className="text-sm text-mute">Turn voided — {state.result.voided}.</p>
          ) : (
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
            </>
          )}
        </div>
      )}

      {state.phase === "turn-intro" && (
        <div className="rounded-2xl border border-accent/40 bg-panel p-6 text-center" style={{ animation: "rise-in 250ms var(--ease-out)" }}>
          <p className="font-display text-2xl tracking-tight">{nameOf(room.describerId ?? "")} describes</p>
          <p className="mt-1 text-sm text-mute">
            {room.describerId === room.meId
              ? "Your card is drawn — study it before round 1."
              : "A secret 2×2 card is being drawn…"}
          </p>
        </div>
      )}

      {state.phase === "game-over" && <GameOver room={room} state={state} />}
    </aside>
  );
}

function GameOver({ room, state }: { room: ReturnType<typeof useRoom>; state: RoomState }) {
  const router = useRouter();
  const ranked = [...state.players].sort((a, b) => b.score - a.score);
  const winner = ranked[0];
  return (
    <div className="rounded-2xl border border-accent/40 bg-panel p-6" style={{ animation: "rise-in 250ms var(--ease-out)" }}>
      <h2 className="font-display text-2xl tracking-tight">
        {winner && winner.score > 0 ? `${winner.name} wins!` : "Nobody scored — a wall of humble pie."}
      </h2>
      <ol className="mt-4 space-y-1.5 text-sm">
        {ranked.map((p, i) => (
          <li key={p.id} className="flex justify-between gap-3">
            <span>
              <span className="tabular text-mute">{i + 1}.</span> {p.name}
            </span>
            <span className="tabular font-semibold">{p.score}</span>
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
      <button onClick={() => router.push("/")} className="mt-2 w-full rounded-xl border border-line px-5 py-2.5 text-sm font-semibold transition-colors hover:border-accent hover:text-accent">
        Back home
      </button>
    </div>
  );
}
