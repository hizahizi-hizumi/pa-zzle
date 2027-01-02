import {
  listPegSolitairePoolEntries,
  listPegSolitairePoolProblemIds,
  toPegSolitairePooledProblem,
} from "@/games/peg-solitaire/problem/problem-pool";
import {
  canSelectPegSolitaireProblemById,
  restorePegSolitaireProblem,
  selectPegSolitaireProblemById,
} from "@/games/peg-solitaire/problem-selection";

const problemId = listPegSolitairePoolProblemIds("3")[0]!;
const selected = selectPegSolitaireProblemById("3", problemId)!;

describe("selectPegSolitaireProblemById", () => {
  test("問題 ID から、その難易度の問題を引くこと", () => {
    const problem = selectPegSolitaireProblemById("3", problemId);

    expect(problem).toEqual(
      toPegSolitairePooledProblem(listPegSolitairePoolEntries("3")[0]!),
    );
  });
});

describe("canSelectPegSolitaireProblemById", () => {
  const cases = [
    ["その難易度の問題 ID は引ける", "3", problemId, true],
    ["別の難易度の問題 ID は引けない", "4", problemId, false],
    ["問題集に無い ID は引けない", "3", "unknown", false],
  ] as const;

  test.each(cases)("%sと答えること", (_, difficulty, id, expected) => {
    const selectable = canSelectPegSolitaireProblemById(difficulty, id);

    expect(selectable).toBe(expected);
  });
});

describe("restorePegSolitaireProblem", () => {
  test("identity から同じ問題を復元すること", () => {
    const restored = restorePegSolitaireProblem(selected.identity);

    expect(restored).toEqual(selected);
  });

  test("問題集に無い identity は復元しないこと", () => {
    const restored = restorePegSolitaireProblem({
      ...selected.identity,
      seed: "missing",
    });

    expect(restored).toBeNull();
  });
});
