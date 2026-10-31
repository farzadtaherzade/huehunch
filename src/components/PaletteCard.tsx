import { cellById } from "@/lib/board";

interface Props {
  card: string[]; // 4 cell ids; index 3 is the target
  revealTarget?: boolean; // mark the bottom-right slot as the target
  compact?: boolean; // chips only, no labels (phone action bar)
  className?: string;
}

/** The 2x2 palette card — the game's brand motif (direction contract). */
export function PaletteCard({ card, revealTarget = false, compact = false, className }: Props) {
  return (
    <div className={`grid grid-cols-2 gap-1.5 ${className ?? ""}`}>
      {card.map((id, i) => {
        const cell = cellById.get(id);
        const isTarget = revealTarget && i === 3;
        return (
          <div key={i} className="relative">
            <div
              className={`aspect-square w-full rounded-md ${isTarget ? "ring-2 ring-accent ring-offset-2 ring-offset-panel" : ""}`}
              style={{ background: cell?.color }}
            />
            {!compact && (
              <div className="mt-1 flex items-center justify-between text-xs leading-none">
                <span className="text-mute tabular">{cell?.label}</span>
                {isTarget && <span className="text-accent" aria-label="target">target</span>}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
