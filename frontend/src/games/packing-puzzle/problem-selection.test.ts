import { createProblemId } from "@pa-zzle/shared/problem-id";
import { listPackingPuzzlePoolProblemIds } from "@/games/packing-puzzle/problem/problem-pool";
import {
  canSelectPackingPuzzleProblemById,
  restorePackingPuzzleProblem,
  selectPackingPuzzleProblemById,
  selectPackingPuzzleProblemForDifficulty,
} from "@/games/packing-puzzle/problem-selection";

describe("selectPackingPuzzleProblemForDifficulty", () => {
  const poolProblemIds = listPackingPuzzlePoolProblemIds("3");

  test("その難易度の問題集から問題を引くこと", () => {
    const selected = selectPackingPuzzleProblemForDifficulty("3", "seed");

    expect(poolProblemIds).toContain(createProblemId(selected.identity));
  });
});

describe("restorePackingPuzzleProblem", () => {
  const selected = selectPackingPuzzleProblemForDifficulty("3", "restore");
  const olderIdentity = { ...selected.identity, generatorVersion: "0" };

  test("今の版の identity から同じ問題を復元すること", () => {
    const restored = restorePackingPuzzleProblem(selected.identity);

    expect(restored).toEqual(selected);
  });

  test("版の違う identity は復元しないこと", () => {
    const restored = restorePackingPuzzleProblem(olderIdentity);

    expect(restored).toBeNull();
  });
});

const problemId = listPackingPuzzlePoolProblemIds("5")[0]!;
const unavailableCases = [
  ["別の難易度", "4", problemId],
  ["問題集に無い ID", "5", "unknown"],
] as const;

describe("selectPackingPuzzleProblemById", () => {
  test("問題 ID から、その難易度の問題を引くこと", () => {
    const selected = selectPackingPuzzleProblemById("5", problemId);

    expect(selected && createProblemId(selected.identity)).toBe(problemId);
  });

  test.each(unavailableCases)(
    "%sの問題 ID には null を返すこと",
    (_, difficulty, id) => {
      const selected = selectPackingPuzzleProblemById(difficulty, id);

      expect(selected).toBeNull();
    },
  );
});

describe("canSelectPackingPuzzleProblemById", () => {
  test("その難易度の問題集にある問題 ID は引けること", () => {
    const selectable = canSelectPackingPuzzleProblemById("5", problemId);

    expect(selectable).toBe(true);
  });

  test.each(unavailableCases)(
    "%sの問題 ID は引けないこと",
    (_, difficulty, id) => {
      const selectable = canSelectPackingPuzzleProblemById(difficulty, id);

      expect(selectable).toBe(false);
    },
  );
});
