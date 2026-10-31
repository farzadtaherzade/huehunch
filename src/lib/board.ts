// The fixed color universe. Pure formula — every player sees the same board
// in every session, forever (PRODUCT.md principle 3).
export const COLS = 24;
export const ROWS = 10;
export const STRIP = 6;
export const ROW_LETTERS = "ABCDEFGHIJ";

export interface BoardCell {
  id: string;
  color: string; // hsl() string
  label: string; // e.g. "B15", "S3"
  strip: boolean;
}

function build(): BoardCell[] {
  const cells: BoardCell[] = [];
  for (let i = 0; i < STRIP; i++) {
    const l = 94 - (i * 82) / (STRIP - 1); // near-white → near-black
    cells.push({ id: `S${i + 1}`, color: `hsl(0 0% ${l}%)`, label: `S${i + 1}`, strip: true });
  }
  for (let r = 0; r < ROWS; r++) {
    const l = 30 + (r * 58) / (ROWS - 1); // deep saturated top → clean pale bottom
    for (let c = 0; c < COLS; c++) {
      const h = c * 15;
      const s = 82 + 10 * Math.sin((r / (ROWS - 1)) * Math.PI); // rich chroma, vivid mids
      cells.push({
        id: `${ROW_LETTERS[r]}${c + 1}`,
        color: `hsl(${h} ${s}% ${l}%)`,
        label: `${ROW_LETTERS[r]}${c + 1}`,
        strip: false,
      });
    }
  }
  return cells;
}

export const boardCells = build();
export const cellById = new Map(boardCells.map((c) => [c.id, c]));

export function cellColor(id: string): string {
  return cellById.get(id)?.color ?? "#000";
}

export function cellLabel(id: string): string {
  return cellById.get(id)?.label ?? id;
}

/** Draw a private 2x2 card: four distinct cells; the bottom-right slot (index 3) is the target. */
export function drawCard(rand: () => number = Math.random): [string, string, string, string] {
  const picked = new Set<string>();
  while (picked.size < 4) picked.add(boardCells[Math.floor(rand() * boardCells.length)].id);
  return [...picked] as [string, string, string, string];
}
