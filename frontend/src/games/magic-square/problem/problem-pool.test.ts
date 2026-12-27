import { createProblemId } from "@pa-zzle/shared/problem-id";
import { difficultyLevels, isInNumericRange } from "@/games/difficulty";
import {
  MAGIC_SQUARE_DIFFICULTY_MODEL_VERSION,
  magicSquareLevelBoardSizes,
} from "@/games/magic-square/difficulty";
import {
  countMagicSquareSeedEmptyLines,
  encodeMagicSquareSeed,
  isMagicSquareSolveWorkload,
  summarizeMagicSquareSeed,
} from "@/games/magic-square/problem/problem";
import {
  findMagicSquarePoolEntryByProblemId,
  findMagicSquarePoolProblemFeatures,
  listMagicSquarePoolEntries,
  listMagicSquarePoolProblemIds,
  _private as problemPoolPrivate,
  restoreMagicSquarePoolEntry,
  toMagicSquarePoolIdentity,
} from "@/games/magic-square/problem/problem-pool";

const { getMagicSquareProblemPoolDifficultyModelVersion } = problemPoolPrivate;

const levels = difficultyLevels.map(({ id }) => id);

const entries = levels.flatMap((level) =>
  listMagicSquarePoolEntries(level).map((entry) => ({ level, entry })),
);

const restoredEntries = entries.map(({ entry }) => ({
  entry,
  restored: restoreMagicSquarePoolEntry(entry),
}));

describe("問題集", () => {
  test("今の難易度の判定モデルで分類した問題集であること", () => {
    const modelVersion = getMagicSquareProblemPoolDifficultyModelVersion();

    expect(modelVersion).toBe(MAGIC_SQUARE_DIFFICULTY_MODEL_VERSION);
  });
});

describe("listMagicSquarePoolEntries", () => {
  test("どのレベルにも500問を返すこと", () => {
    const counts = levels.map(
      (level) => listMagicSquarePoolEntries(level).length,
    );

    expect(counts).toEqual(levels.map(() => 500));
  });
});

describe("restoreMagicSquarePoolEntry", () => {
  test("どの問題も復元でき、作業の量に盤面から数えた量と問題集の読みの量を持たせること", () => {
    const mismatched = restoredEntries.filter(({ entry, restored }) => {
      const { problem, workload } = restored;
      const [, stuckPlaceCount, tier3PlaceCount, stuckSweepTotal] = entry;
      return (
        !isMagicSquareSolveWorkload(workload) ||
        workload.cellCount !== problem.givens.cells.length ||
        workload.emptyCellCount !==
          problem.givens.cells.filter((cell) => cell === null).length ||
        workload.stuckPlaceCount !== stuckPlaceCount ||
        workload.tier3PlaceCount !== tier3PlaceCount ||
        workload.stuckSweepTotal !== stuckSweepTotal
      );
    });

    expect(mismatched).toEqual([]);
  });
});

describe("encodeMagicSquareSeed", () => {
  test("問題集のどの項目も、復元した問題を符号化し直すと項目の seed と同じ文字列になること", () => {
    const changed = restoredEntries.filter(
      ({ entry, restored }) =>
        encodeMagicSquareSeed(restored.problem.givens.cells) !== entry[0],
    );

    expect(changed).toEqual([]);
  });
});

describe("toMagicSquarePoolIdentity", () => {
  test("盤面の一辺を、そのレベルが許す大きさにすること", () => {
    const outside = entries.filter(
      ({ level, entry }) =>
        !isInNumericRange(
          toMagicSquarePoolIdentity(entry).conditions.size,
          magicSquareLevelBoardSizes[level],
        ),
    );

    expect(outside).toEqual([]);
  });
});

describe("listMagicSquarePoolProblemIds", () => {
  test("全レベルの問題 ID を重なりなく返すこと", () => {
    const problemIds = levels.flatMap((level) =>
      listMagicSquarePoolProblemIds(level),
    );

    expect(new Set(problemIds).size).toBe(problemIds.length);
  });

  test("問題集の並び順で、項目の identity から求めた ID を返すこと", () => {
    const problemIds = listMagicSquarePoolProblemIds("2");

    expect(problemIds).toEqual(
      listMagicSquarePoolEntries("2").map((entry) =>
        createProblemId(toMagicSquarePoolIdentity(entry)),
      ),
    );
  });
});

describe("findMagicSquarePoolEntryByProblemId", () => {
  const [problemId] = listMagicSquarePoolProblemIds("3");

  test("そのレベルの問題 ID から問題集の項目を引くこと", () => {
    const entry = findMagicSquarePoolEntryByProblemId("3", problemId!);

    expect(entry).toBe(listMagicSquarePoolEntries("3")[0]);
  });

  test("別のレベルの問題 ID には null を返すこと", () => {
    const entry = findMagicSquarePoolEntryByProblemId("4", problemId!);

    expect(entry).toBeNull();
  });
});

describe("findMagicSquarePoolProblemFeatures", () => {
  const [problemId] = listMagicSquarePoolProblemIds("1");

  const [seed] = listMagicSquarePoolEntries("1")[0]!;

  test("盤面の一辺・最初から置いてある数の個数・マスが全部空いている列の本数を、問題集の項目の seed から返すこと", () => {
    const features = findMagicSquarePoolProblemFeatures("1", problemId!);

    expect(features).toEqual({
      ...summarizeMagicSquareSeed(seed),
      emptyLineCount: countMagicSquareSeedEmptyLines(seed),
    });
  });

  test("問題集に無い ID には null を返すこと", () => {
    const features = findMagicSquarePoolProblemFeatures("1", "unknown");

    expect(features).toBeNull();
  });
});
