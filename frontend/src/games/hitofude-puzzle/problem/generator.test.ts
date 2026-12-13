import { countHitofudePuzzleHoleLayoutViolations } from "@/games/hitofude-puzzle/problem/generation/hole-layout";
import { countHitofudePuzzleSolutions } from "@/games/hitofude-puzzle/problem/generation/solver";
import { getHitofudePuzzleSymmetryKey } from "@/games/hitofude-puzzle/problem/generation/symmetry";
import { generateHitofudePuzzleProblem } from "@/games/hitofude-puzzle/problem/generator";
import {
  assertHitofudePuzzleProblem,
  createHitofudePuzzleProblemIdentity,
  type HitofudePuzzleProblemIdentity,
  hitofudePuzzleBoardSizes,
} from "@/games/hitofude-puzzle/problem/problem";
import { isHitofudePuzzleSolved } from "@/games/hitofude-puzzle/puzzle/rules";

describe("generateHitofudePuzzleProblem", () => {
  const generatedBySize = new Map(
    hitofudePuzzleBoardSizes.map(
      (size) =>
        [
          size,
          generateHitofudePuzzleProblem(
            createHitofudePuzzleProblemIdentity(size, 0, 0),
          ),
        ] as const,
    ),
  );
  const identity = createHitofudePuzzleProblemIdentity(6, 0, 0);
  const generated = generatedBySize.get(6)!;

  test.each(hitofudePuzzleBoardSizes)(
    "一辺 %i・先読みの重さの目標 0 で、穴が見た目の基準を満たす一意解の問題を作ること",
    (size) => {
      const { problem, solution } = generatedBySize.get(size)!;
      const search = countHitofudePuzzleSolutions(problem);
      const assertProblem = () => assertHitofudePuzzleProblem(problem);

      expect(assertProblem).not.toThrow();
      expect(problem.size).toBe(size);
      expect(countHitofudePuzzleHoleLayoutViolations(problem)).toBe(0);
      expect(isHitofudePuzzleSolved(problem, solution)).toBe(true);
      expect(search.status).toBe("complete");
      expect(search.solutionCount).toBe(1);
      expect(search.firstSolutions[0]).toEqual(solution);
    },
  );

  test("問題の同型判定キーを返すこと", () => {
    const symmetryKey = getHitofudePuzzleSymmetryKey(generated.problem);

    expect(generated.symmetryKey).toBe(symmetryKey);
  });

  test("同じ identity から同じ問題を作り、identity をそのまま返すこと", () => {
    const second = generateHitofudePuzzleProblem(structuredClone(identity));

    expect(second.problem).toEqual(generated.problem);
    expect(second.identity).toEqual(identity);
  });

  test("seed が違えば別の問題を作ること", () => {
    const other = generateHitofudePuzzleProblem(
      createHitofudePuzzleProblemIdentity(6, 0, 1),
    );

    expect(other.problem).not.toEqual(generated.problem);
  });

  const invalidIdentities: readonly [string, HitofudePuzzleProblemIdentity][] =
    [
      [
        "対応していない生成器の版",
        {
          ...identity,
          generatorVersion:
            "1" as HitofudePuzzleProblemIdentity["generatorVersion"],
        },
      ],
      [
        "対応していない盤面の大きさ",
        {
          ...identity,
          conditions: {
            size: 10 as HitofudePuzzleProblemIdentity["conditions"]["size"],
            targetLookaheadLoad: 0,
          },
        },
      ],
      [
        "対応していない先読みの重さの目標",
        {
          ...identity,
          conditions: {
            size: 6,
            targetLookaheadLoad:
              5 as HitofudePuzzleProblemIdentity["conditions"]["targetLookaheadLoad"],
          },
        },
      ],
    ];

  test.each(invalidIdentities)("%s を拒否すること", (_, invalidIdentity) => {
    const act = () => generateHitofudePuzzleProblem(invalidIdentity);

    expect(act).toThrow();
  });
});
