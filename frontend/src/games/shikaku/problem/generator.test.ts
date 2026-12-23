import { listShikakuGenerationConditions } from "@/games/shikaku/difficulty";
import { countShikakuSolutions } from "@/games/shikaku/problem/generation/exact-solver";
import { createShikakuReadingBoard } from "@/games/shikaku/problem/generation/reading-board";
import { generateShikakuProblem } from "@/games/shikaku/problem/generator";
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
