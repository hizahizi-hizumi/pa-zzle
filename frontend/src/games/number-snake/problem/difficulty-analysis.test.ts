import {
  analyzeNumberSnakeDifficulty,
  createNumberSnakeSolveWorkload,
} from "@/games/number-snake/problem/difficulty-analysis";
import { decodeNumberSnakeProblem } from "@/games/number-snake/problem/encoded-path";
import researchCases from "@/games/number-snake/problem/generation/research-difficulty-cases.json";
import { parseNumberSnakeBoard } from "@/games/number-snake/puzzle/board";

describe("analyzeNumberSnakeDifficulty", () => {
  test.each(researchCases.cases)(
    "調査と同じ読みの量になること（レベル $level の候補 $candidateNumber）",
    ({ encodedPath, features }) => {
      const analysis = analyzeNumberSnakeDifficulty(
        decodeNumberSnakeProblem(encodedPath),
      );

      const measured =
        analysis.status === "analyzed"
          ? {
              ...analysis.scale,
              ...analysis.reading,
              solvableInOrder: analysis.solvableInOrder,
            }
          : null;

      expect(measured).toEqual(
        expect.objectContaining({
          ...features,
          entryRatio: expect.closeTo(features.entryRatio, 3),
        }),
      );
    },
  );

  const invalidCases = [
    ["答えが2つある", ["1 . .", ". . .", ". . 9"]],
    ["続く数字が離れて見えている", ["1 . 2", ". . .", "9 . ."]],
  ] as const;

  test.each(invalidCases)("%s盤面を、成り立たないとすること", (_, rows) => {
    const analysis = analyzeNumberSnakeDifficulty({
      board: parseNumberSnakeBoard(rows),
    });

    expect(analysis).toEqual({ status: "invalid" });
  });

  const boardNeedingRememberedCandidates = parseNumberSnakeBoard([
    "13 . .  .  .",
    ".  . .  17 .",
    ".  . 10 21 .",
    "1  3 .  25 .",
    ".  . .  .  23",
  ]);

  test("答えが1つでも、消した候補を覚えておかないと解けない盤面を、評価できないとすること", () => {
    const analysis = analyzeNumberSnakeDifficulty({
      board: boardNeedingRememberedCandidates,
    });

    expect(analysis).toEqual({ status: "unsupported" });
  });
});

describe("createNumberSnakeSolveWorkload", () => {
  test("分析の量から、置く数字の数と読みの回数を作業の量にすること", () => {
    const workload = createNumberSnakeSolveWorkload({
      status: "analyzed",
      solvableInOrder: false,
      scale: { size: 8, hiddenNumberCount: 42, longestHiddenRunLength: 5 },
      reading: {
        cellReadingCount: 3,
        immediateContradictionCount: 4,
        lookaheadCount: 5,
        strongLookaheadCount: 4,
        maximumHeldNumberCount: 6,
        heldNumberCount: 17,
        entryRatio: 0.1,
        widestCandidateCount: 5.5,
      },
    });

    expect(workload).toEqual({
      hiddenNumberCount: 42,
      cellReadingCount: 3,
      immediateContradictionCount: 4,
      lookaheadCount: 5,
      heldNumberCount: 17,
    });
  });
});
