import { traceLightUpHumanSolve } from "@/games/light-up/problem/generation/human-solver";
import { createLightUpReadingBoard } from "@/games/light-up/problem/generation/reading-board";
import { generateLightUpProblem } from "@/games/light-up/problem/generator";
import {
  assertLightUpProblem,
  LIGHT_UP_GENERATOR_VERSION,
  type LightUpGenerationConditions,
  type LightUpProblemIdentity,
} from "@/games/light-up/problem/problem";
import { formatLightUpBoard } from "@/games/light-up/puzzle/board";

function identityOf(
  seed: string,
  conditions: Partial<LightUpGenerationConditions> = {},
): LightUpProblemIdentity {
  return {
    generatorVersion: LIGHT_UP_GENERATOR_VERSION,
    seed,
    conditions: {
      size: 7,
      blackDensity: 0.25,
      pointSymmetric: false,
      clueRemovalCheck: "reading",
      clueKeepRatio: 0,
      ...conditions,
    },
  };
}

function countClues(rows: readonly string[]): number {
  return rows.join("").replace(/[^0-4]/g, "").length;
}

describe("generateLightUpProblem", () => {
  describe("同じ identity から2回作った場合", () => {
    const identity = identityOf("1000002", { size: 6, blackDensity: 0.15 });

    test("同じ盤面になること", () => {
      const first = generateLightUpProblem(identity);
      const second = generateLightUpProblem(identity);

      expect(second).toEqual(first);
    });
  });

  describe("読むモデルで解けるときだけ数字を外した場合", () => {
    const result = generateLightUpProblem(identityOf("4"));
    const rows =
      result.status === "generated"
        ? formatLightUpBoard(result.problem.board)
        : [];

    test("候補を作れること", () => {
      const { status } = result;

      expect(status).toBe("generated");
    });

    test("一辺の正方形で、読むモデルで解ける問題になること", () => {
      const validate = () =>
        result.status === "generated" && assertLightUpProblem(result.problem);
      const solveStatus = traceLightUpHumanSolve(
        createLightUpReadingBoard(rows),
      ).status;

      expect(validate).not.toThrow();
      expect(rows).toHaveLength(7);
      expect(solveStatus).toBe("solved");
    });
  });

  describe("数字を残す目安を変えた場合", () => {
    const keepAll = generateLightUpProblem(
      identityOf("10", { clueRemovalCheck: "uniqueness", clueKeepRatio: 0.6 }),
    );
    const keepFew = generateLightUpProblem(
      identityOf("10", { clueRemovalCheck: "uniqueness", clueKeepRatio: 0 }),
    );

    test("どちらも候補を作れること", () => {
      const statuses = [keepAll.status, keepFew.status];

      expect(statuses).toEqual(["generated", "generated"]);
    });

    test("目安が大きいほど数字が多く残ること", () => {
      const [keptAll, keptFew] = [keepAll, keepFew].map((result) =>
        result.status === "generated"
          ? countClues(formatLightUpBoard(result.problem.board))
          : 0,
      );

      expect(keptAll).toBeGreaterThan(keptFew ?? 0);
    });
  });

  test("数字を全部付けても確かめ方を満たさない候補を除くこと", () => {
    const result = generateLightUpProblem(
      identityOf("1000000", {
        size: 6,
        blackDensity: 0.15,
        pointSymmetric: true,
      }),
    );

    expect(result).toEqual({
      status: "rejected",
      reason: "ambiguous-with-all-clues",
    });
  });

  test("版の違う identity を拒むこと", () => {
    const act = () =>
      generateLightUpProblem({
        ...identityOf("7"),
        generatorVersion: "1" as typeof LIGHT_UP_GENERATOR_VERSION,
      });

    expect(act).toThrow();
  });
});
