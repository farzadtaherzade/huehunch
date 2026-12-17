"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { boardCells, COLS, ROWS, STRIP } from "@/lib/board";
import { pawnColor } from "@/lib/game";

export interface BoardPawn {
  playerId: string;
  cell: string;
  playerIndex: number;
}

export interface BoardHighlight {
  cell: string;
  target: boolean;
}

interface Props {
  interactive?: boolean;
  pawns?: BoardPawn[];
  pendingCell?: string | null; // my uncommitted selection
  pendingPawn?: { cell: string; playerIndex: number } | null; // my local pawn
  allowedCells?: Set<string>; // round-2 column lock: off-limit cells dim + refuse clicks
  highlights?: BoardHighlight[]; // judging pause: the card laid onto the board
  onPick?: (cellId: string) => void;
  onHoverCell?: (label: string | null) => void;
  className?: string;
}

interface Node {
  id: string;
  label: string;
  color: string;
  r: number; // -1 = grayscale strip
  c: number;
}

// Display order: strip row, then rows A..J. Pure formula, same everywhere.
const NODES: Node[] = [
  ...Array.from({ length: STRIP }, (_, i) => {
    const cell = boardCells[i];
    return { id: cell.id, label: cell.label, color: cell.color, r: -1, c: i };
  }),
  ...boardCells.slice(STRIP).map((cell, i) => ({
    id: cell.id,
    label: cell.label,
    color: cell.color,
    r: Math.floor(i / COLS),
    c: i % COLS,
  })),
];

function gridPos(node: Node): React.CSSProperties {
  const row = node.r === -1 ? 2 : node.r + 3;
  const col = node.r === -1 ? 2 + node.c * 4 : node.c + 2;
  return { gridRow: row, gridColumn: node.r === -1 ? `${col} / span 4` : col };
}

export function ColorBoard({
  interactive = false,
  pawns = [],
  pendingCell = null,
  pendingPawn = null,
  allowedCells,
  highlights = [],
  onPick,
  onHoverCell,
  className,
}: Props) {
  const cellEls = useRef(new Map<string, HTMLElement>());
  const pawnEls = useRef(new Map<string, HTMLElement>());
  const prevPawnCell = useRef(new Map<string, string>());
  const [cursor, setCursor] = useState<{ r: number; c: number } | null>(null);

  const pawnsByCell = useMemo(() => {
    const map = new Map<string, BoardPawn[]>();
    for (const p of pawns) {
      const list = map.get(p.cell) ?? [];
      list.push(p);
      map.set(p.cell, list);
    }
    return map;
  }, [pawns]);

  const highlightByCell = useMemo(() => {
    const map = new Map<string, BoardHighlight>();
    for (const h of highlights) map.set(h.cell, h);
    return map;
  }, [highlights]);

  // Pawn moves become visible: FLIP — measure the old and new cell, start the
  // dot at the old position, and let a transform transition carry it across.
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    for (const p of pawns) {
      const dot = pawnEls.current.get(p.playerId);
      const prev = prevPawnCell.current.get(p.playerId);
      if (!dot) {
        prevPawnCell.current.set(p.playerId, p.cell);
        continue;
      }
      if (reduce) {
        dot.style.transform = "";
        prevPawnCell.current.set(p.playerId, p.cell);
        continue;
      }
      if (prev && prev !== p.cell) {
        const from = cellEls.current.get(prev)?.getBoundingClientRect();
        const to = cellEls.current.get(p.cell)?.getBoundingClientRect();
        const dotRect = dot.getBoundingClientRect();
        if (from && to) {
          const dx = from.left + from.width / 2 - (to.left + to.width / 2);
          const dy = from.top + from.height / 2 - (to.top + to.height / 2);
          dot.style.animation = "none";
          dot.style.transition = "none";
          dot.style.transform = `translate(${dx}px, ${dy}px)`;
          void dot.offsetWidth;
          dot.style.transition = "transform 250ms cubic-bezier(0.23,1,0.32,1)";
          dot.style.transform = "translate(0, 0)";
          void dotRect;
        }
      } else if (!prev) {
        dot.style.animation = "pawn-drop 200ms var(--ease-out) backwards";
      }
      prevPawnCell.current.set(p.playerId, p.cell);
    }
  }, [pawns]);

  const pickable = (id: string) => !allowedCells || allowedCells.has(id);
  const start = NODES.find(n => n.r === cursor?.r && n.c === cursor.c && pickable(n.id))
    ?? NODES.find(n => n.id === pendingCell && pickable(n.id))
    ?? NODES.find(n => pickable(n.id));

  function onKeyDown(event: React.KeyboardEvent) {
    if (!start || !event.key.startsWith("Arrow")) return;
    event.preventDefault();
    let { r, c } = start;
    if (event.key === "ArrowLeft") c--;
    if (event.key === "ArrowRight") c++;
    if (event.key === "ArrowUp") {
      if (r === 0) c = Math.floor(c / 4);
      r--;
    }
    if (event.key === "ArrowDown") {
      if (r === -1) c *= 4;
      r++;
    }
    const next = NODES.find(n => n.r === r && n.c === c);
    if (next && pickable(next.id)) cellEls.current.get(next.id)?.focus();
  }

  return (
    <div
      className={`game-board grid select-none gap-px bg-ink ${className ?? ""}`}
      style={{
        gridTemplateColumns: "auto repeat(24, minmax(0, 1fr))",
        gridTemplateRows: "auto repeat(11, minmax(0, 1fr))",
      }}
      onKeyDown={interactive ? onKeyDown : undefined}
      role={interactive ? "group" : undefined}
      aria-label={interactive ? "Color board" : undefined}
    >
      <span aria-hidden />
      {Array.from({ length: COLS }, (_, i) => (
        <span key={`n${i}`} aria-hidden className="pb-0.5 text-center text-[11px] leading-none text-mute tabular">
          {i + 1}
        </span>
      ))}
      {NODES.map((node) => {
        const dots = pawnsByCell.get(node.id);
        const showPendingPawn = pendingPawn?.cell === node.id;
        const selected = pendingCell === node.id;
        const highlight = highlightByCell.get(node.id);
        const canPick = interactive && pickable(node.id);
        const inner = (
          <>
            {highlight && (
              <span
                aria-hidden
                className={`pointer-events-none absolute inset-0 z-20 rounded-[2px] ${
                  highlight.target ? "ring-2 ring-accent" : "ring-2 ring-white/85"
                }`}
              />
            )}
            {selected && (
              <span aria-hidden className="pointer-events-none absolute inset-0 z-10 rounded-[2px] border-2 border-white/90" />
            )}
            {(dots || showPendingPawn) && (
              <span className="pointer-events-none absolute inset-0 z-10 flex flex-wrap items-center justify-center">
                {showPendingPawn && (
                  <span
                    ref={(el) => {
                      if (el) pawnEls.current.set("__pending", el);
                    }}
                    className="board-dot rounded-full border-2 border-white outline outline-ink"
                    style={{ background: pawnColor(pendingPawn.playerIndex) }}
                  />
                )}
                {dots?.map((p) => (
                  <span
                    key={p.playerId}
                    ref={(el) => {
                      if (el) pawnEls.current.set(p.playerId, el);
                      else pawnEls.current.delete(p.playerId);
                    }}
                    className="board-dot rounded-full border-2 border-white outline outline-ink"
                    style={{ background: pawnColor(p.playerIndex) }}
                  />
                ))}
              </span>
            )}
          </>
        );
        const shared = {
          "aria-label": canPick ? `Color ${node.label}` : undefined,
          "aria-disabled": interactive && !canPick ? true : undefined,
          onPointerEnter: canPick ? () => onHoverCell?.(node.label) : undefined,
          onPointerLeave: interactive ? () => onHoverCell?.(null) : undefined,
        };
        const dim = (interactive && !canPick) || (highlights.length && !highlight && !dots) ? " opacity-25" : "";
        const base = `relative rounded-[2px] transition-[transform,opacity] duration-150 [transition-timing-function:var(--ease-out)]${dim}`;
        if (canPick) {
          return (
            <button
              key={node.id}
              ref={(el) => {
                if (el) cellEls.current.set(node.id, el);
              }}
              tabIndex={node === start ? 0 : -1}
              onClick={() => onPick?.(node.id)}
              onFocus={() => {
                setCursor({ r: node.r, c: node.c });
                onHoverCell?.(node.label);
              }}
              onBlur={() => onHoverCell?.(null)}
              aria-pressed={selected}
              {...shared}
              className={`${base} hover:z-30 hover:scale-[1.16] focus-visible:z-30`}
              style={{ ...gridPos(node), background: node.color }}
            >
              {inner}
            </button>
          );
        }
        return (
          <div
            key={node.id}
            ref={(el) => {
              if (el) cellEls.current.set(node.id, el);
              else cellEls.current.delete(node.id);
            }}
            aria-hidden={!interactive || undefined}
            {...shared}
            className={`${base} ${interactive ? "cursor-not-allowed" : ""}`}
            style={{ ...gridPos(node), background: node.color }}
          >
            {inner}
          </div>
        );
      })}
      {Array.from({ length: ROWS }, (_, r) => (
        <span
          key={`L${r}`}
          aria-hidden
          className="self-center pr-0.5 text-[11px] leading-none text-mute"
          style={{ gridRow: r + 3, gridColumn: 1 }}
        >
          {"ABCDEFGHIJ"[r]}
        </span>
      ))}
    </div>
  );
}
