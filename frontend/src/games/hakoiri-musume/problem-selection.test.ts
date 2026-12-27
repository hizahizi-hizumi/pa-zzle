import { createProblemId } from "@pa-zzle/shared/problem-id";
import { difficultyLevels } from "@/games/difficulty";
import { createHakoiriMusumeProblemIdentity } from "@/games/hakoiri-musume/problem/problem";
import {
  listHakoiriMusumePoolEntries,
  listHakoiriMusumePoolProblemIds,
} from "@/games/hakoiri-musume/problem/problem-pool";
import {
  canSelectHakoiriMusumeProblemById,
  selectHakoiriMusumeProblemById,
  selectHakoiriMusumeProblemForDifficulty,
} from "@/games/hakoiri-musume/problem-selection";

describe("selectHakoiriMusumeProblemForDifficulty", () => {
  const cases = difficultyLevels.map(({ id }) => id);

  test.each(cases)("レベル %s の問題集から1問を選ぶこと", (difficulty) => {
    const selected = selectHakoiriMusumeProblemForDifficulty(
      difficulty,
      "hakoiri-selection",
    );

    expect(listHakoiriMusumePoolProblemIds(difficulty)).toContain(
      createProblemId(selected.identity),
    );
  });
});

describe("selectHakoiriMusumeProblemById", () => {
  const [problemId] = listHakoiriMusumePoolProblemIds("1");
  const [board, optimalMoveCount, preparationLength] =
    listHakoiriMusumePoolEntries("1")[0]!;

  test("問題 ID で引いた問題を作業の量とともに復元すること", () => {
    const selected = selectHakoiriMusumeProblemById("1", problemId!);

    expect(selected?.identity.seed).toBe(board);
    expect(selected?.workload).toEqual({ optimalMoveCount, preparationLength });
  });

  test("別の難易度の問題 ID は引けないこと", () => {
    const selected = selectHakoiriMusumeProblemById("2", problemId!);
    const selectable = canSelectHakoiriMusumeProblemById("2", problemId!);

    expect(selected).toBeNull();
    expect(selectable).toBe(false);
  });
});

describe("canSelectHakoiriMusumeProblemById", () => {
  describe("問題集に無い基準の盤の問題の場合", () => {
    const problemId = createProblemId(
      createHakoiriMusumeProblemIdentity("shi.AAhiAA..hihi.hi."),
    );

    test("選べないこと", () => {
      const selectable = canSelectHakoiriMusumeProblemById("1", problemId);

      expect(selectable).toBe(false);
    });
  });
});
