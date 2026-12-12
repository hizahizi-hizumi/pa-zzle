import { difficultyLevels } from "@/games/difficulty";
import type { NurikabeRecordedProblemIdentity } from "@/games/nurikabe/problem/problem";
import { listNurikabePoolProblemIds } from "@/games/nurikabe/problem/problem-pool";
import {
  canSelectNurikabeProblemById,
  restoreNurikabeProblem,
  selectNurikabeProblemById,
  selectNurikabeProblemForDifficulty,
} from "@/games/nurikabe/problem-selection";
import { createProblemId } from "@/games/problem-id";

const difficulties = difficultyLevels.map(({ id }) => id);

describe("selectNurikabeProblemForDifficulty", () => {
  test.each(difficulties)(
    "難易度 %s で同じ seed から同じ問題を選ぶこと",
    (difficulty) => {
      const first = selectNurikabeProblemForDifficulty(difficulty, "seed-a");
      const second = selectNurikabeProblemForDifficulty(difficulty, "seed-a");

      expect(second).toEqual(first);
    },
  );

  test("選んだ結果に、問題と identity と基準時間に使う作業の量だけを伴うこと", () => {
    const selected = selectNurikabeProblemForDifficulty("1", "seed-a");

    expect(Object.keys(selected).sort()).toEqual([
      "identity",
      "problem",
      "workload",
    ]);
  });
});

describe("selectNurikabeProblemById", () => {
  const [problemId = ""] = listNurikabePoolProblemIds("3");

  test("問題 ID から、その ID の問題を選ぶこと", () => {
    const selected = selectNurikabeProblemById("3", problemId);

    expect(selected && createProblemId(selected.identity)).toBe(problemId);
  });

  test("別の難易度の問題 ID は選べないこと", () => {
    const selectable = canSelectNurikabeProblemById("2", problemId);

    expect(selectable).toBe(false);
  });
});

describe("restoreNurikabeProblem", () => {
  const selected = selectNurikabeProblemForDifficulty("5", "seed-a");
  const recordedIdentity = structuredClone(selected.identity);
  const unknownIdentities: readonly [
    string,
    NurikabeRecordedProblemIdentity,
  ][] = [
    ["生成器の版が今と違う", { ...selected.identity, generatorVersion: "0" }],
    ["問題集に無い seed", { ...selected.identity, seed: "nk-unknown" }],
    [
      "盤の大きさが違う",
      {
        ...selected.identity,
        conditions: {
          ...selected.identity.conditions,
          width: selected.identity.conditions.width + 1,
        },
      },
    ],
  ];

  test("問題集の identity から同じ問題を復元すること", () => {
    const restored = restoreNurikabeProblem(recordedIdentity);

    expect(restored).toEqual(selected);
  });

  test.each(unknownIdentities)(
    "%s identity は復元できないこと",
    (_, identity) => {
      const restored = restoreNurikabeProblem(identity);

      expect(restored).toBeNull();
    },
  );
});
