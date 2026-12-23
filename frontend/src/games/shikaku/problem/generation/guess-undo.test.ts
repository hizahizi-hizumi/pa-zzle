import { measureShikakuGuessUndoAverage } from "@/games/shikaku/problem/generation/guess-undo";
import researchCases from "@/games/shikaku/problem/generation/research-difficulty-cases.json";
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

  const fixedCases = [
    [
      "L5 に採る線ちょうどの問題",
      "5067493",
      ".6..6..6../........../.4...8..4./4........6/......4.4./6..6....../......6.../6.....4.../........../..8......./.....g...c/4.........",
      2,
    ],
    [
      "戻す回数がとても多い問題",
      "5169605",
      "......4.../.....a..4./..6.4.6..6/4........./.......8../..6.....4./.....c..../..6......./....6....4/8.....a.../........../..6....6..",
      9.6,
    ],
    [
      "1手先の要る問題",
      "4000344",
      "......8../9.....4../....8..8./.....6.../.4..4..../..8.....6/...8...../........./......8..",
      1.55,
    ],
  ] as const;

  test.each(fixedCases)(
    "%s を、問題集に採ったときと同じ平均にすること",
    (_, seed, encodedBoard, expected) => {
      const average = measureShikakuGuessUndoAverage(
        { board: parseShikakuBoard(encodedBoard.split("/")) },
        seed,
      );

      expect(average).toBe(expected);
    },
  );

  test("同じ seed なら同じ値になること", () => {
    const averages = [1, 2].map(() =>
      measureShikakuGuessUndoAverage(deepProblem, "seed"),
    );

    expect(averages[0]).toBe(averages[1]);
  });
});
