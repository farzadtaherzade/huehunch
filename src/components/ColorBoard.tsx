"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { boardCells, COLS, ROWS, STRIP } from "@/lib/board";
import { pawnColor } from "@/lib/game";

export interface BoardPawn {
  playerId: string;
  cell: string;
  playerIndex: number;
}

interface Props {
  interactive?: boolean;
  pawns?: BoardPawn[];
  pendingCell?: string | null; // my uncommitted selection
  pendingPawn?: { cell: string; playerIndex: number } | null; // my local pawn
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
  onPick,
  onHoverCell,
  className,
}: Props) {
  const refs = useRef(new Map<string, HTMLElement>());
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

  const onKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (!cursor) return;
    let { r, c } = cursor;
    if (e.key === "ArrowLeft") c -= 1;
    else if (e.key === "ArrowRight") c += 1;
    else if (e.key === "ArrowUp") r = r === -1 ? 0 : Math.max(-1, r - 1);
    else if (e.key === "ArrowDown") r = Math.min(ROWS - 1, r + 1);
    else return;
    e.preventDefault();
    if (r === -1) c = Math.max(0, Math.min(STRIP - 1, c));
    else c = Math.max(0, Math.min(COLS - 1, c));
    setCursor({ r, c });
    const id = NODES.find((n) => n.r === r && n.c === c)?.id;
    if (id) refs.current.get(id)?.focus();
  }, [cursor]);

  return (
    <div
      className={`grid select-none gap-px bg-ink ${className ?? ""}`}
      style={{
        gridTemplateColumns: "auto repeat(24, 1fr)",
        gridTemplateRows: "auto auto repeat(10, 1fr)",
        aspectRatio: "25 / 12",
      }}
      onKeyDown={interactive ? onKeyDown : undefined}
      role={interactive ? "grid" : undefined}
      aria-label={interactive ? "Color board" : undefined}
    >
      <span aria-hidden />
      {Array.from({ length: COLS }, (_, i) => (
        <span
          key={`n${i}`}
          aria-hidden
          className="text-center text-[8px] leading-none text-mute/70 tabular pb-0.5"
        >
          {i + 1}
        </span>
      ))}
      {NODES.map((node) => {
        const dots = pawnsByCell.get(node.id);
        const showPendingPawn = pendingPawn?.cell === node.id;
        const selected = pendingCell === node.id;
        const inner = (
          <>
            {selected && <span aria-hidden className="pointer-events-none absolute inset-0 rounded-[2px] border-2 border-white/90" />}
            {(dots || showPendingPawn) && (
              <span className="pointer-events-none absolute inset-0 flex flex-wrap items-center justify-center gap-0.5 p-0.5">
                {showPendingPawn && (
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-white/90 shadow-[0_0_0_1px_rgba(0,0,0,0.55)]"
                    style={{ background: pawnColor(pendingPawn.playerIndex), animation: "pawn-drop 200ms var(--ease-out)" }}
                  />
                )}
                {dots?.map((p, i) => (
                  <span
                    key={p.playerId}
                    className="h-2.5 w-2.5 rounded-full border border-white/90 shadow-[0_0_0_1px_rgba(0,0,0,0.55)]"
                    style={{
                      background: pawnColor(p.playerIndex),
                      animation: `pawn-drop 200ms var(--ease-out) ${i * 50}ms backwards`,
                    }}
                  />
                ))}
              </span>
            )}
          </>
        );
        const shared = {
          "aria-label": interactive ? `Color ${node.label}` : undefined,
          onPointerEnter: interactive ? () => onHoverCell?.(node.label) : undefined,
          onPointerLeave: interactive ? () => onHoverCell?.(null) : undefined,
        };
        return node.r === -1 ? (
          interactive ? (
            <button
              key={node.id}
              ref={(el) => {
                if (el) refs.current.set(node.id, el);
                else refs.current.delete(node.id);
              }}
              tabIndex={cursor ? -1 : 0}
              onClick={() => onPick?.(node.id)}
              onFocus={() => setCursor({ r: node.r, c: node.c })}
              {...shared}
              className="relative rounded-[2px] transition-transform duration-150 [transition-timing-function:var(--ease-out)] hover:z-10 hover:scale-[1.12] focus-visible:z-10"
              style={{ ...gridPos(node), background: node.color }}
            >
              {inner}
            </button>
          ) : (
            <div key={node.id} aria-hidden className="relative rounded-[2px]" style={{ ...gridPos(node), background: node.color }}>
              {inner}
            </div>
          )
        ) : (
          <NodeCell
            key={node.id}
            node={node}
            interactive={interactive}
            inner={inner}
            shared={shared}
            cursor={cursor}
            onPick={onPick}
            onFocus={() => setCursor({ r: node.r, c: node.c })}
            register={(el) => {
              if (el) refs.current.set(node.id, el);
              else refs.current.delete(node.id);
            }}
          />
        );
      })}
      {Array.from({ length: ROWS }, (_, r) => (
        <span
          key={`L${r}`}
          aria-hidden
          className="self-center text-[8px] leading-none text-mute/70 pr-0.5"
          style={{ gridRow: r + 3, gridColumn: 1 }}
        >
          {"ABCDEFGHIJ"[r]}
        </span>
      ))}
    </div>
  );
}

function NodeCell({
  node,
  interactive,
  inner,
  shared,
  cursor,
  onPick,
  onFocus,
  register,
}: {
  node: Node;
  interactive: boolean;
  inner: React.ReactNode;
  shared: Record<string, unknown>;
  cursor: { r: number; c: number } | null;
  onPick?: (id: string) => void;
  onFocus: () => void;
  register: (el: HTMLElement | null) => void;
}) {
  if (!interactive) {
    return (
      <div aria-hidden className="relative rounded-[2px]" style={{ ...gridPos(node), background: node.color }}>
        {inner}
      </div>
    );
  }
  return (
    <button
      ref={register}
      tabIndex={cursor && (cursor.r !== node.r || cursor.c !== node.c) ? -1 : 0}
      onClick={() => onPick?.(node.id)}
      onFocus={onFocus}
      {...shared}
      className="relative rounded-[2px] transition-transform duration-150 [transition-timing-function:var(--ease-out)] hover:z-10 hover:scale-[1.12]"
      style={{ ...gridPos(node), background: node.color }}
    >
      {inner}
    </button>
  );
}
