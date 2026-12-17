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
    for (const p of players) {
      const pos = posOf(p);
      const prev = prevPos.current.get(p.id);
      const dot = pawnEls.current.get(p.id);
      if (!dot) {
        prevPos.current.set(p.id, pos);
        continue;
      }
      const stack = players.filter(other => posOf(other) === pos);
      const offset = (stack.indexOf(p) - (stack.length - 1) / 2) * 7;
      if (prev !== undefined && prev !== pos) {
        const from = spaceEls.current.get(prev)?.getBoundingClientRect();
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
      <span className="shrink-0 self-center pr-1 text-xs font-semibold text-mute tabular">0</span>
      <div className="relative flex flex-1 items-stretch gap-px">
        {Array.from({ length: trackLength + 1 }, (_, i) => {
          const l = 22 + (i / trackLength) * 28;
          return (
            <div
              key={i}
              ref={(el) => {
                if (el) spaceEls.current.set(i, el);
                else spaceEls.current.delete(i);
              }}
              className="relative h-5 flex-1 rounded-[2px]"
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
              title={`${p.name}: ${p.score}`}
              className="pointer-events-none absolute top-1/2 h-3 w-3 -translate-y-1/2 rounded-full border-2 border-white outline outline-ink"
              style={{
                left: `${((pos + 0.5) / (trackLength + 1)) * 100}%`,
                marginLeft: "-6px",
                background: pawnColor(players.indexOf(p)),
              }}
            />
          );
        })}
      </div>
      <span className="shrink-0 self-center pl-1 text-xs font-semibold text-accent tabular">{trackLength}</span>
    </div>
  );
}
