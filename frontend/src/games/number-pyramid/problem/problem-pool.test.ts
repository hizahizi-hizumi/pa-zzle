import { createProblemId } from "@pa-zzle/shared/problem-id";
import { difficultyLevels } from "@/games/difficulty";
import type { NumberPyramidProblem } from "@/games/number-pyramid/problem/problem";
import {
  findNumberPyramidPoolProblemFeatures,
  listNumberPyramidPoolEntries,
  listNumberPyramidPoolProblemIds,
  toNumberPyramidPooledProblem,
} from "@/games/number-pyramid/problem/problem-pool";
import {
  NUMBER_PYRAMID_BASE_VALUES,
  parseNumberPyramidBoard,
} from "@/games/number-pyramid/puzzle/board";

const pooledProblems = difficultyLevels.flatMap(({ id }) =>
  listNumberPyramidPoolEntries(id).map(toNumberPyramidPooledProblem),
);

function stackCells(base: readonly number[]): number[] {
  return base.length === 0
    ? []
    : [
        ...base,
        ...stackCells(
          base.slice(1).map((value, index) => (base[index] ?? 0) + value),
        ),
      ];
}

/** いちばん下の段の並びを全部試し、最初からある数と合う並びを数える。 */
function countAnswers({
  clues: { baseSize, cells },
}: NumberPyramidProblem): number {
  function visit(base: readonly number[]): number {
    if (base.length === baseSize) {
      return stackCells(base).every(
        (value, cellIndex) =>
          cells[cellIndex] === null || cells[cellIndex] === value,
      )
        ? 1
        : 0;
    }
    return NUMBER_PYRAMID_BASE_VALUES.filter(
      (value) => !base.includes(value),
    ).reduce((count, value) => count + visit([...base, value]), 0);
  }
  return visit([]);
}

describe("toNumberPyramidPooledProblem", () => {
  test("下の段の答えから段を積み、見せるマスの数だけを最初からある数にすること", () => {
    const pooled = toNumberPyramidPooledProblem(["6513:0,7,9"]);

    expect(pooled).toEqual({
      problem: {
        clues: parseNumberPyramidBoard(["27", "17 .", ". . .", "6 . . ."]),
      },
      identity: {
        generatorVersion: "1",
        seed: "6513:0,7,9",
        conditions: { baseSize: 4, clueCount: 3 },
      },
      emptyCellCount: 7,
    });
  });

  test.each([
    ["見せるマスが無い", "6513:"],
    ["盤の外のマスを見せる", "6513:0,10"],
    ["遊べない大きさ", "651:0"],
  ])("%s問題を拒否すること", (_, encodedProblem) => {
    const act = () => toNumberPyramidPooledProblem([encodedProblem]);

    expect(act).toThrow(RangeError);
  });

  test("全問の答えが1つだけであること", () => {
    const answerCounts = pooledProblems.map(({ problem }) =>
      countAnswers(problem),
    );

    expect(answerCounts).toEqual(pooledProblems.map(() => 1));
  });
});

describe("findNumberPyramidPoolProblemFeatures", () => {
  const problemId = createProblemId(
    toNumberPyramidPooledProblem(listNumberPyramidPoolEntries("1")[0]!)
      .identity,
  );

  test("その ID の問題の、下の段のマスの数と最初からある数の個数を返すこと", () => {
    const features = findNumberPyramidPoolProblemFeatures("1", problemId);

    expect(features).toEqual({ baseSize: 4, clueCount: 3 });
  });

  const unknownCases = [
    ["問題集に無い ID", "1", "unknown"],
    ["別の難易度の ID", "2", problemId],
  ] as const;

  test.each(unknownCases)(
    "%s には null を返すこと",
    (_, difficulty, unknownId) => {
      const features = findNumberPyramidPoolProblemFeatures(
        difficulty,
        unknownId,
      );

      expect(features).toBeNull();
    },
  );
});

describe("listNumberPyramidPoolProblemIds", () => {
  test("問題集の順に、互いに異なる問題 ID を返すこと", () => {
    const problemIds = difficultyLevels.flatMap(({ id }) =>
      listNumberPyramidPoolProblemIds(id),
    );

    expect(problemIds).toEqual(
      pooledProblems.map(({ identity }) => createProblemId(identity)),
    );
    expect(new Set(problemIds).size).toBe(problemIds.length);
  });
});
