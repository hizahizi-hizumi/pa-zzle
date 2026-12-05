import type { ReadingMove } from "@/games/solitaire/problem/generation/reading-model";
import { measureSolitaireSolutionWorkload } from "@/games/solitaire/problem/generation/solution-workload";

function toFoundation(card: number): ReadingMove {
  return { kind: "F", card, from: 0, to: -1, chain: [] };
}

describe("measureSolitaireSolutionWorkload", () => {
  test("組札へ運ぶ52手のほかの手を数え、足場の札は1枚を1手と数えること", () => {
    const solution: ReadingMove[] = [
      { kind: "R", card: 10, from: 0, to: 1, chain: [] },
      {
        kind: "P",
        card: 20,
        from: 2,
        to: 3,
        chain: [
          { card: 30, source: "stock" },
          { card: 40, source: "foundation" },
        ],
      },
      ...Array.from({ length: 52 }, (_, card) => toFoundation(card)),
    ];

    const workload = measureSolitaireSolutionWorkload(solution);

    expect(workload).toEqual({ extraMoveCount: 4 });
  });

  test("組札から列へ戻した札をもう一度組札へ運ぶ手も数えること", () => {
    const solution: ReadingMove[] = [
      ...Array.from({ length: 52 }, (_, card) => toFoundation(card)),
      { kind: "B", card: 51, from: -1, to: 0, chain: [] },
      toFoundation(51),
    ];

    const workload = measureSolitaireSolutionWorkload(solution);

    expect(workload).toEqual({ extraMoveCount: 2 });
  });
});
