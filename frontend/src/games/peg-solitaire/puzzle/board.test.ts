import {
  countPegSolitairePegs,
  findPegSolitaireHole,
} from "@/games/peg-solitaire/puzzle/board";
import { parsePegSolitaireGrid } from "@/games/peg-solitaire/puzzle/grid-notation";

const { board, pegs } = parsePegSolitaireGrid([" # ", "#.#", " . "]);

describe("findPegSolitaireHole", () => {
  const cases = [
    ["最初の穴", { row: 0, column: 1 }, 0],
    ["行をまたいだ後の穴", { row: 1, column: 0 }, 1],
    ["最後の穴", { row: 2, column: 1 }, 4],
    ["穴の無い角", { row: 0, column: 0 }, null],
    ["盤の外", { row: -1, column: 1 }, null],
  ] as const;

  test.each(cases)("%sを、行と列から引くこと", (_, position, expected) => {
    const holeIndex = findPegSolitaireHole(board, position);

    expect(holeIndex).toBe(expected);
  });
});

describe("countPegSolitairePegs", () => {
  test("刺さっているペグだけを数えること", () => {
    const count = countPegSolitairePegs(pegs);

    expect(count).toBe(3);
  });
});
