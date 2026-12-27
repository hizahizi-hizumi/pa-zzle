import { createProblemId } from "@pa-zzle/shared/problem-id";
import { listFleetPuzzlePoolProblemIds } from "@/games/fleet-puzzle/problem/problem-pool";
import {
  canSelectFleetPuzzleProblemById,
  restoreFleetPuzzleProblem,
  selectFleetPuzzleProblemById,
  selectFleetPuzzleProblemForDifficulty,
} from "@/games/fleet-puzzle/problem-selection";

describe("selectFleetPuzzleProblemForDifficulty", () => {
  test("その難易度の問題集から問題を引くこと", () => {
    const selected = selectFleetPuzzleProblemForDifficulty("3", "seed");

    expect(listFleetPuzzlePoolProblemIds("3")).toContain(
      createProblemId(selected.identity),
    );
  });
});

describe("restoreFleetPuzzleProblem", () => {
  const selected = selectFleetPuzzleProblemForDifficulty("3", "restore-seed");

  test("今の版の identity から同じ問題を復元すること", () => {
    const restored = restoreFleetPuzzleProblem(selected.identity);

    expect(restored).toEqual(selected);
  });

  test("版の違う identity は復元しないこと", () => {
    const restored = restoreFleetPuzzleProblem({
      ...selected.identity,
      generatorVersion: "0",
    });

    expect(restored).toBeNull();
  });
});

describe("selectFleetPuzzleProblemById", () => {
  const [problemId = ""] = listFleetPuzzlePoolProblemIds("5");

  test("問題 ID から、その難易度の問題を引くこと", () => {
    const selected = selectFleetPuzzleProblemById("5", problemId);

    expect(selected?.problem.board.size).toBe(10);
  });
});

describe("canSelectFleetPuzzleProblemById", () => {
  const [problemId = ""] = listFleetPuzzlePoolProblemIds("5");
  const cases = [
    ["その難易度の問題", "5", problemId, true],
    ["別の難易度の問題", "4", problemId, false],
    ["問題集に無い ID", "5", "unknown", false],
  ] as const;

  test.each(cases)("%s を引けるか返すこと", (_, difficulty, id, expected) => {
    const selectable = canSelectFleetPuzzleProblemById(difficulty, id);

    expect(selectable).toBe(expected);
  });
});
