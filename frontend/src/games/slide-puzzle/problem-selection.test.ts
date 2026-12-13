import { difficultyLevels } from "@/games/difficulty";
import {
  assessSlidePuzzleDifficulty,
  type SlidePuzzleDifficulty,
  slidePuzzleDifficultyCriteria,
} from "@/games/slide-puzzle/difficulty";
import { analyzeSlidePuzzleDifficulty } from "@/games/slide-puzzle/problem/difficulty-analysis";
import { solveSlidePuzzleOptimally } from "@/games/slide-puzzle/problem/generation/solver";
import { generateSlidePuzzleBoard } from "@/games/slide-puzzle/problem/generator";
import type { SlidePuzzleProblemIdentity } from "@/games/slide-puzzle/problem/problem";
import {
  decodeSlidePuzzlePoolEntry,
  listSlidePuzzlePoolEntries,
} from "@/games/slide-puzzle/problem/problem-pool";
import {
  restoreSlidePuzzlePooledProblem,
  selectSlidePuzzleProblemForDifficulty,
} from "@/games/slide-puzzle/problem-selection";
import { isSolvableSlidePuzzleBoard } from "@/games/slide-puzzle/puzzle/rules";

const difficulties = difficultyLevels.map(({ id }) => id);

describe("問題集", () => {
  test.each(difficulties)(
    "レベル %s の全問題が可解で、保存した最短手数からそのレベルと判定されること",
    (difficulty) => {
      const levels = listSlidePuzzlePoolEntries(difficulty).map((entry) => {
        const { identity, optimalMoveCount } =
          decodeSlidePuzzlePoolEntry(entry);
        const board = generateSlidePuzzleBoard(
          identity.seed,
          identity.conditions,
        );
        if (!isSolvableSlidePuzzleBoard(board)) {
          return null;
        }
        const assessment = assessSlidePuzzleDifficulty(
          analyzeSlidePuzzleDifficulty(board, optimalMoveCount),
        );
        return assessment.status === "classified"
          ? assessment.difficulty
          : assessment.status;
      });

      expect(levels.length).toBeGreaterThanOrEqual(100);
      expect(new Set(levels)).toEqual(new Set([difficulty]));
    },
  );

  test.each(difficulties)(
    "レベル %s の全問題がそのレベルの盤面サイズで作られていること",
    (difficulty) => {
      const boardSizes = listSlidePuzzlePoolEntries(difficulty).map(
        ([, boardSize]) => boardSize,
      );

      expect(new Set(boardSizes)).toEqual(
        new Set([slidePuzzleDifficultyCriteria[difficulty].boardSize]),
      );
    },
  );

  // 重い盤面はテストで解かず、3×3 と 4×4 の短い問題だけを見る。
  const shortCases = [
    ...listSlidePuzzlePoolEntries("1").slice(0, 10),
    ...[...listSlidePuzzlePoolEntries("2")]
      .sort((left, right) => left[3] - right[3])
      .slice(0, 5),
  ].map(
    ([seed, size, scrambleLength, optimalMoveCount]) =>
      [
        seed,
        generateSlidePuzzleBoard(seed, { size, scrambleLength }),
        optimalMoveCount,
      ] as const,
  );

  test.each(shortCases)(
    "%s は保存した最短手数を solver で再現できること",
    (_seed, board, optimalMoveCount) => {
      const result = solveSlidePuzzleOptimally(board);

      expect(result).toMatchObject({ status: "solved", optimalMoveCount });
    },
  );
});

describe("selectSlidePuzzleProblemForDifficulty", () => {
  const difficulty: SlidePuzzleDifficulty = "3";
  const poolEntries = listSlidePuzzlePoolEntries(difficulty);

  test("同じ seed で同じ問題を選ぶこと", () => {
    const first = selectSlidePuzzleProblemForDifficulty(difficulty, "seed-a");
    const second = selectSlidePuzzleProblemForDifficulty(difficulty, "seed-a");

    expect(second).toEqual(first);
  });

  test("渡したレベルの問題集の項目を、その最短手数とともに選ぶこと", () => {
    const selected = selectSlidePuzzleProblemForDifficulty(
      difficulty,
      "seed-a",
    );

    expect(
      poolEntries.some(
        ([seed, boardSize, scrambleLength, optimalMoveCount]) =>
          seed === selected.identity.seed &&
          boardSize === selected.identity.conditions.size &&
          scrambleLength === selected.identity.conditions.scrambleLength &&
          optimalMoveCount === selected.optimalMoveCount,
      ),
    ).toBe(true);
  });
});

describe("restoreSlidePuzzlePooledProblem", () => {
  const pooledProblems = listSlidePuzzlePoolEntries("3")
    .slice(0, 3)
    .map((entry) => [entry[0], decodeSlidePuzzlePoolEntry(entry)] as const);
  const unmatchedIdentities: readonly [string, SlidePuzzleProblemIdentity][] = [
    [
      "問題集に無い seed",
      {
        generatorVersion: "1",
        seed: "not-in-pool",
        conditions: { size: 4, scrambleLength: 30 },
      },
    ],
    [
      "seed と撹拌手数は問題集の項目と同じで盤面サイズだけが違う",
      {
        generatorVersion: "1",
        seed: "sp4-20-8",
        conditions: { size: 5, scrambleLength: 20 },
      },
    ],
  ];

  test.each(pooledProblems)(
    "問題集にある識別情報から盤面と最短手数を復元すること: %s",
    (_seed, { identity, optimalMoveCount }) => {
      const result = restoreSlidePuzzlePooledProblem(identity);

      expect(result).toEqual({
        problem: {
          initialBoard: generateSlidePuzzleBoard(
            identity.seed,
            identity.conditions,
          ),
        },
        identity,
        optimalMoveCount,
      });
    },
  );

  test.each(unmatchedIdentities)(
    "問題集の項目と一致しない識別情報では null を返すこと: %s",
    (_, identity) => {
      const result = restoreSlidePuzzlePooledProblem(identity);

      expect(result).toBeNull();
    },
  );
});
