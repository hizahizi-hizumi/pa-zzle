import { countPegSolitaireClusters } from "@/games/peg-solitaire/puzzle/clusters";
import { parsePegSolitaireGrid } from "@/games/peg-solitaire/puzzle/grid-notation";

describe("countPegSolitaireClusters", () => {
  const cases = [
    {
      name: "上下左右につながったペグは1つ",
      grid: parsePegSolitaireGrid(["##.", ".##", ".#."]),
      expected: 1,
    },
    {
      name: "斜めに隣り合うだけのペグは別",
      grid: parsePegSolitaireGrid(["#.#", ".#.", "..."]),
      expected: 3,
    },
    {
      name: "離れて始まり、後の行でつながるペグは1つ",
      grid: parsePegSolitaireGrid(["#.#", "#.#", "###"]),
      expected: 1,
    },
    {
      name: "ペグが無ければ0",
      grid: parsePegSolitaireGrid(["...", "..."]),
      expected: 0,
    },
  ];

  test.each(cases)(
    "$nameと数えること",
    ({ grid: { board, pegs }, expected }) => {
      const count = countPegSolitaireClusters(board, pegs);

      expect(count).toBe(expected);
    },
  );
});
