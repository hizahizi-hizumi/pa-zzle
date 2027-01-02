import { createProblemId } from "@pa-zzle/shared/problem-id";
import { listWadoKaichinPoolProblemIds } from "@/games/wado-kaichin/problem/problem-pool";
import {
  canSelectWadoKaichinProblemById,
  restoreWadoKaichinProblem,
  selectWadoKaichinProblemById,
  selectWadoKaichinProblemForDifficulty,
} from "@/games/wado-kaichin/problem-selection";

describe("selectWadoKaichinProblemForDifficulty", () => {
  test("その難易度の問題集から問題を引くこと", () => {
    const selected = selectWadoKaichinProblemForDifficulty("3", "seed");

    expect(listWadoKaichinPoolProblemIds("3")).toContain(
      createProblemId(selected.identity),
    );
  });
});

describe("restoreWadoKaichinProblem", () => {
  const selected = selectWadoKaichinProblemForDifficulty("3", "restore-seed");

  test("今の版の identity から同じ問題を復元すること", () => {
    const restored = restoreWadoKaichinProblem(selected.identity);

    expect(restored).toEqual(selected);
  });

  test("版の違う identity は復元しないこと", () => {
    const restored = restoreWadoKaichinProblem({
      ...selected.identity,
      generatorVersion: "0",
    });

    expect(restored).toBeNull();
  });
});

describe("selectWadoKaichinProblemById", () => {
  const [problemId = ""] = listWadoKaichinPoolProblemIds("5");

  test("問題 ID から、その難易度の問題を引くこと", () => {
    const selected = selectWadoKaichinProblemById("5", problemId);

    expect(selected && createProblemId(selected.identity)).toBe(problemId);
  });

  const unavailableCases = [
    ["別の難易度", "4", problemId],
    ["問題集に無い ID", "5", "unknown"],
  ] as const;

  test.each(unavailableCases)(
    "%s の問題 ID は引けないこと",
    (_, difficulty, id) => {
      const selectable = canSelectWadoKaichinProblemById(difficulty, id);

      expect(selectable).toBe(false);
    },
  );
});
