import { createProblemId } from "@pa-zzle/shared/problem-id";
import { listLineConnectPoolProblemIds } from "@/games/line-connect/problem/problem-pool";
import {
  canSelectLineConnectProblemById,
  restoreLineConnectProblem,
  selectLineConnectProblemById,
  selectLineConnectProblemForDifficulty,
} from "@/games/line-connect/problem-selection";

const difficulty = "3";
const selected = selectLineConnectProblemForDifficulty(difficulty, "seed");
const problemId = createProblemId(selected.identity);

describe("selectLineConnectProblemForDifficulty", () => {
  test("その難易度の問題集から問題を引くこと", () => {
    const problemIds = listLineConnectPoolProblemIds(difficulty);

    expect(problemIds).toContain(problemId);
  });
});

describe("restoreLineConnectProblem", () => {
  test("今の版の identity から同じ問題を復元すること", () => {
    const restored = restoreLineConnectProblem(selected.identity);

    expect(restored).toEqual(selected);
  });

  test("版の違う identity は復元しないこと", () => {
    const restored = restoreLineConnectProblem({
      ...selected.identity,
      generatorVersion: "0",
    });

    expect(restored).toBeNull();
  });
});

describe("selectLineConnectProblemById", () => {
  test("問題 ID から、その難易度の問題を引くこと", () => {
    const found = selectLineConnectProblemById(difficulty, problemId);

    expect(found).toEqual(selected);
  });
});

describe("canSelectLineConnectProblemById", () => {
  const cases = [
    ["その難易度の問題 ID", difficulty, problemId, true],
    ["別の難易度の問題 ID", "4", problemId, false],
    ["問題集に無い ID", difficulty, "unknown", false],
  ] as const;

  test.each(cases)("%sを引けるか判定すること", (_, level, id, expected) => {
    const selectable = canSelectLineConnectProblemById(level, id);

    expect(selectable).toBe(expected);
  });
});
