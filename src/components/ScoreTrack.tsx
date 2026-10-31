"use client";

// The score track: the grayscale pawn strip from the reference board. Each
// player's pawn rests on the space matching their score and slides forward
// (FLIP-measured transform) when points land at the judging pause.

import { useEffect, useRef } from "react";
import { pawnColor, type Player } from "@/lib/game";

interface Props {
  players: Player[];
  trackLength: number;
  className?: string;
}

export function ScoreTrack({ players, trackLength, className }: Props) {
  const spaceEls = useRef(new Map<number, HTMLElement>());
  const pawnEls = useRef(new Map<string, HTMLElement>());
  const prevPos = useRef(new Map<string, number>());

  useEffect(() => {
    const posOf = (p: Player) => Math.min(p.score, trackLength);
    const stackIdx = new Map<string, number>();
    const stackSize = new Map<string, number>();
    const seen = new Map<number, number>();
    for (const p of players) {
      const pos = posOf(p);
      const n = seen.get(pos) ?? 0;
      seen.set(pos, n + 1);
      stackIdx.set(p.id, n);
      stackSize.set(p.id, seen.get(pos)!);
    }
    for (const p of players) {
      const pos = posOf(p);
      const prev = prevPos.current.get(p.id);
      const dot = pawnEls.current.get(p.id);
      if (!dot) {
        prevPos.current.set(p.id, pos);
        continue;
      }
      const offset = (stackIdx.get(p.id)! - (stackSize.get(p.id)! - 1) / 2) * 8;
      if (prev !== undefined && prev !== pos) {
        const from = spaceEls.current.get(Math.min(prev, trackLength))?.getBoundingClientRect();
        const to = spaceEls.current.get(pos)?.getBoundingClientRect();
        if (from && to) {
          const dx = from.left + from.width / 2 - (to.left + to.width / 2);
          dot.style.transition = "none";
          dot.style.transform = `translateX(calc(${dx}px + ${offset}px))`;
          void dot.offsetWidth;
          dot.style.transition = "transform 250ms cubic-bezier(0.23,1,0.32,1)";
          dot.style.transform = `translateX(${offset}px)`;
        }
      } else {
        dot.style.transform = `translateX(${offset}px)`;
      }
      prevPos.current.set(p.id, pos);
    }
  }, [players, trackLength]);

  return (
    <div className={`flex items-stretch gap-px ${className ?? ""}`} aria-label={`Score track, first to ${trackLength} wins`}>
      <span className="shrink-0 self-center pr-1 text-[8px] leading-none text-mute/70 tabular">START</span>
      <div className="relative flex flex-1 items-stretch gap-px">
        {Array.from({ length: trackLength }, (_, i) => {
          const l = 84 - (i / (trackLength - 1)) * 70;
          return (
            <div
              key={i}
              ref={(el) => {
                if (el) spaceEls.current.set(i + 1, el);
                else spaceEls.current.delete(i + 1);
              }}
              className="relative h-4 flex-1 rounded-[2px]"
              style={{ background: `hsl(0 0% ${l}%)` }}
            />
          );
        })}
        {players.map((p) => {
          const pos = Math.min(p.score, trackLength);
          return (
            <span
              key={p.id}
              ref={(el) => {
                if (el) pawnEls.current.set(p.id, el);
                else pawnEls.current.delete(p.id);
              }}
              aria-label={`${p.name}: ${p.score}`}
              className="pointer-events-none absolute top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full border border-white/90 shadow-[0_0_0_1px_rgba(0,0,0,0.55)]"
              style={{
                left: `${((pos - 0.5) / trackLength) * 100}%`,
                marginLeft: "-5px",
                background: pawnColor(players.indexOf(p)),
              }}
            />
          );
        })}
      </div>
      <span className="shrink-0 self-center pl-1 text-[8px] leading-none text-accent tabular">FINISH</span>
    </div>
  );
}
