import { difficultyLevels } from "@/games/difficulty";
import { assessWaterSortDifficulty } from "@/games/water-sort/difficulty";
import {
  decodeWaterSortPoolEntry,
  listWaterSortPoolEntries,
} from "@/games/water-sort/problem/problem-pool";
import { selectWaterSortProblemForDifficulty } from "@/games/water-sort/problem-selection";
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

describe("selectWaterSortProblemForDifficulty", () => {
  const difficulty = "3";
  const poolEntries = listWaterSortPoolEntries(difficulty).map(
    decodeWaterSortPoolEntry,
  );

  test("その難易度の問題集から選んだ項目を、項目の最短手数とともに標準初期形の問題へ復元すること", () => {
    const selected = selectWaterSortProblemForDifficulty(difficulty, "seed-a");
    const entry = poolEntries.find(
      ({ identity }) => identity.seed === selected.identity.seed,
    );

    expect(selected.identity).toEqual(entry?.identity);
    expect(selected.optimalMoveCount).toBe(entry?.optimalMoveCount);
    expect(
      isStandardWaterSortInitialState(
        selected.problem.initialState,
        selected.identity.conditions.colorCount,
        selected.identity.conditions.emptyBottleCount,
      ),
    ).toBe(true);
  });
});
