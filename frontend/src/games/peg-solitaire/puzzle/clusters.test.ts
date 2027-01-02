import { countPegSolitaireClusters } from "@/games/peg-solitaire/puzzle/clusters";
import { parsePegSolitaireGrid } from "@/games/peg-solitaire/puzzle/grid-notation";

describe("countPegSolitaireClusters", () => {
  const cases = [
    ["上下左右につながったペグは1つ", ["##.", ".##", ".#."], 1],
    ["斜めに隣り合うだけのペグは別", ["#.#", ".#.", "..."], 3],
    ["離れて始まり、後の行でつながるペグは1つ", ["#.#", "#.#", "###"], 1],
    ["ペグが無ければ0", ["...", "..."], 0],
  ] as const;

  test.each(cases)("%sと数えること", (_, rows, expected) => {
    const { board, pegs } = parsePegSolitaireGrid(rows);

    const count = countPegSolitaireClusters(board, pegs);

    expect(count).toBe(expected);
  });
});
