import { difficultyLevels } from "@/games/difficulty";
import { assessWaterSortDifficulty } from "@/games/water-sort/difficulty";
import {
  decodeWaterSortPoolEntry,
  listWaterSortPoolEntries,
  listWaterSortPoolProblemIds,
} from "@/games/water-sort/problem/problem-pool";
import { selectWaterSortProblemById } from "@/games/water-sort/problem-selection";
import { isStandardWaterSortInitialState } from "@/games/water-sort/puzzle/state";

const difficulties = difficultyLevels.map(({ id }) => id);

describe("問題集", () => {
  test.each(difficulties)(
    "難易度 %s の全問題が判定条件を満たすこと",
    (difficulty) => {
      const entries = listWaterSortPoolEntries(difficulty);

      expect(entries.length).toBeGreaterThan(0);
      for (const entry of entries) {
        const { identity, stuckRate } = decodeWaterSortPoolEntry(entry);
        expect(
          assessWaterSortDifficulty({
            conditions: identity.conditions,
            stuckRate,
          }),
        ).toEqual({ status: "classified", difficulty });
      }
    },
  );
});

describe("selectWaterSortProblemById", () => {
  const { identity, optimalMoveCount } = decodeWaterSortPoolEntry(
    listWaterSortPoolEntries("3")[0]!,
  );
  const [problemId] = listWaterSortPoolProblemIds("3");

  test("その難易度の問題集から選んだ項目を、項目の最短手数とともに標準初期形の問題へ復元すること", () => {
    const selected = selectWaterSortProblemById("3", problemId!)!;

    expect(selected.identity).toEqual(identity);
    expect(selected.optimalMoveCount).toBe(optimalMoveCount);
    expect(
      isStandardWaterSortInitialState(
        selected.problem.initialState,
        identity.conditions.colorCount,
        identity.conditions.emptyBottleCount,
      ),
    ).toBe(true);
  });
});
