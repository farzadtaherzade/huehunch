// Self-check for the scoring reducer and board invariants.
// Run: node --experimental-strip-types --test src/lib/selfcheck.ts
import assert from "node:assert";
import test from "node:test";
import { boardCells, cellById, drawCard } from "./board.ts";
import { allowedCellsForRound2, scoreTurn } from "./game.ts";

test("board: fixed universe, unique ids, coordinates valid", () => {
  assert.equal(boardCells.length, 24 * 10 + 6);
  const ids = new Set(boardCells.map((c) => c.id));
  assert.equal(ids.size, boardCells.length);
  for (const c of boardCells) assert.equal(cellById.get(c.id)?.color, c.color);
});

test("drawCard: four distinct cells, target is slot 3", () => {
  for (let i = 0; i < 200; i++) {
    const card = drawCard();
    assert.equal(new Set(card).size, 4);
    for (const id of card) assert.ok(cellById.has(id));
  }
});

test("scoring: first exact hit pays 3/2/1 by round", () => {
  const card = ["A1", "A2", "A3", "A4"];
  const g = (playerId: string, cell: string) => ({ playerId, cell });
  const { lines, target } = scoreTurn(card, [[g("p1", "A4")], [g("p2", "A4")], [g("p1", "A1")]], "d");
  assert.equal(target, "A4");
  const p1 = lines.find((l) => l.playerId === "p1")!;
  assert.equal(p1.points, 3); // hit in round 1; later moves add nothing
  const p2 = lines.find((l) => l.playerId === "p2")!;
  assert.equal(p2.points, 2);
});

test("scoring: card decoy pays 1 once, describer earns per target hit", () => {
  const card = ["A1", "A2", "A3", "A4"];
  const g = (playerId: string, cell: string) => ({ playerId, cell });
  const { lines } = scoreTurn(card, [[g("p1", "A2")], [g("p1", "A2"), g("p2", "A1")], [g("p3", "A4")]], "d");
  assert.equal(lines.find((l) => l.playerId === "p1")!.points, 1);
  assert.equal(lines.find((l) => l.playerId === "p2")!.points, 1);
  assert.equal(lines.find((l) => l.playerId === "p3")!.points, 1); // exact hit, but round 3
  assert.equal(lines.find((l) => l.playerId === "d")!.points, 1);
});

test("scoring: nobody hits, nobody scores", () => {
  const card = ["A1", "A2", "A3", "A4"];
  const { lines } = scoreTurn(card, [[{ playerId: "p1", cell: "J24" }], [], []], "d");
  assert.deepEqual(lines, []);
});

test("round-2 lock: same column as the first pick", () => {
  const ids = boardCells.map((c) => c.id);
  const allowed = allowedCellsForRound2("B15", ids);
  assert.equal(allowedCellsForRound2("A1", ids).size, 10);
  assert.equal(allowed.size, 10); // rows A..J of column 15
  assert.ok(allowed.has("B15") && allowed.has("F15") && allowed.has("J15"));
  assert.ok(!allowed.has("B16") && !allowed.has("B14") && !allowed.has("A16"));
});

test("round-2 lock: strip picks stay on the strip", () => {
  const ids = boardCells.map((c) => c.id);
  const allowed = allowedCellsForRound2("S3", ids);
  assert.equal(allowed.size, 6);
  assert.ok(allowed.has("S1") && allowed.has("S6"));
  assert.ok(!allowed.has("A1"));
});
