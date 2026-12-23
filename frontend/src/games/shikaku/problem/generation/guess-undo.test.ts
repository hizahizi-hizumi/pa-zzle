import { measureShikakuGuessUndoAverage } from "@/games/shikaku/problem/generation/guess-undo";
import researchCases from "@/games/shikaku/problem/generation/research-difficulty-cases.json";
import {
  listShikakuPoolEntries,
  toShikakuPooledProblem,
} from "@/games/shikaku/problem/problem-pool";
import { parseShikakuBoard } from "@/games/shikaku/puzzle/board";

function toProblem(source: string) {
  const encodedBoard =
    researchCases.cases.find((researchCase) => researchCase.source === source)
      ?.board ?? "";
  return { board: parseShikakuBoard(encodedBoard.split("/")) };
}

describe("measureShikakuGuessUndoAverage", () => {
  // 調査の問題。50002431 は2手先が何度も要り、1000004 は置き方が1つの数字だけで解ける。
  const deepProblem = toProblem("50002431");

  test("先読みの要る問題では戻し、基本の読みで解ける問題では戻さないこと", () => {
    const deepAverage = measureShikakuGuessUndoAverage(deepProblem, "seed");
    const easyAverage = measureShikakuGuessUndoAverage(
      toProblem("1000004"),
      "seed",
    );

    expect(deepAverage).toBeGreaterThan(0);
    expect(easyAverage).toBe(0);
  });

  test("問題集のレベル5の問題では、平均2回以上戻すこと", () => {
    const entries = listShikakuPoolEntries("5");
    const sampled = [0, 1, 250, 499].map((position) =>
      toShikakuPooledProblem(entries[position]!),
    );

    const averages = sampled.map(({ problem, identity }) =>
      measureShikakuGuessUndoAverage(problem, identity.seed),
    );

    expect(averages.every((average) => average >= 2)).toBe(true);
  });

  test("同じ seed なら同じ値になること", () => {
    const averages = [1, 2].map(() =>
      measureShikakuGuessUndoAverage(deepProblem, "seed"),
    );

    expect(averages[0]).toBe(averages[1]);
  });
});
