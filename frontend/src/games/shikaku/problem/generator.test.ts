import { listShikakuGenerationConditions } from "@/games/shikaku/difficulty";
import { countShikakuSolutions } from "@/games/shikaku/problem/generation/exact-solver";
import { createShikakuReadingBoard } from "@/games/shikaku/problem/generation/reading-board";
import {
  _private,
  generateShikakuProblem,
} from "@/games/shikaku/problem/generator";
import {
  assertShikakuProblem,
  SHIKAKU_GENERATOR_VERSION,
  type ShikakuProblemIdentity,
} from "@/games/shikaku/problem/problem";

describe("generateShikakuProblem", () => {
  const identities = listShikakuGenerationConditions("5").map(
    (conditions, index): ShikakuProblemIdentity => ({
      generatorVersion: SHIKAKU_GENERATOR_VERSION,
      seed: String(index),
      conditions,
    }),
  );
  const results = identities.map(generateShikakuProblem);
  const problems = results.flatMap((result) =>
    result.status === "generated" ? [result.problem] : [],
  );

  test("同じ identity から同じ結果になること", () => {
    const regenerated = identities.map(generateShikakuProblem);

    expect(regenerated).toEqual(results);
  });

  test("作れた候補が、問題の形を守り、答えが1つだけになること", () => {
    const validate = () => problems.forEach(assertShikakuProblem);
    const solutionCounts = problems.map(
      ({ board }) =>
        countShikakuSolutions(createShikakuReadingBoard(board)).solutionCount,
    );

    expect(validate).not.toThrow();
    expect(problems.length).toBeGreaterThan(0);
    expect(new Set(solutionCounts)).toEqual(new Set([1]));
  });

  test("版の違う identity を拒むこと", () => {
    const act = () =>
      generateShikakuProblem({
        ...identities[0]!,
        generatorVersion: "0" as typeof SHIKAKU_GENERATOR_VERSION,
      });

    expect(act).toThrow(RangeError);
  });
});

describe("readRejectionReason", () => {
  const { readRejectionReason } = _private;
  const cases = [
    ["答えが2つ見つかった", 2, false, "ambiguous"],
    ["答えが1つのまま数え切れなかった", 1, true, "uncounted"],
    ["答えが見つからないまま数え切れなかった", 0, true, "uncounted"],
    ["答えが1つと数え切れた", 1, false, "unreadable"],
  ] as const;

  test.each(cases)(
    "%s 盤面の理由を分けること",
    (_, solutionCount, exceededNodeLimit, expected) => {
      const reason = readRejectionReason({ solutionCount, exceededNodeLimit });

      expect(reason).toBe(expected);
    },
  );
});
