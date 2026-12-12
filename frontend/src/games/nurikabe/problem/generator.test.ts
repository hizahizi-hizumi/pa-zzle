import { assessNurikabeDifficulty } from "@/games/nurikabe/difficulty";
import { analyzeNurikabeDifficulty } from "@/games/nurikabe/problem/difficulty-analysis";
import {
  generateNurikabeCandidate,
  nurikabeCandidateConditions,
} from "@/games/nurikabe/problem/generator";
import { isNurikabeSolved } from "@/games/nurikabe/puzzle/rules";
import { createProblemSeededRandom } from "@/games/problem-seed";

describe("nurikabeCandidateConditions", () => {
  test("盤 6・7・8・9・10・12 と、島の大きさの上限3通り・伸ばす確率2通りの組を並べること", () => {
    const sizes = new Set(nurikabeCandidateConditions.map(({ size }) => size));

    expect(nurikabeCandidateConditions).toHaveLength(36);
    expect([...sizes]).toEqual([6, 7, 8, 9, 10, 12]);
  });
});

describe("generateNurikabeCandidate", () => {
  const conditions = { size: 8, islandSizeLimit: 7, growProbability: 0.85 };

  function generate(seed: string) {
    return generateNurikabeCandidate(
      conditions,
      createProblemSeededRandom(seed),
    );
  }

  test("同じ乱数の列から同じ候補を作ること", () => {
    const first = generate("nurikabe-candidate-test");
    const second = generate("nurikabe-candidate-test");

    expect(second).toEqual(first);
  });

  test("作った問題は、作った答えが決まりを満たし、読むモデルで解き切れて、同じ分類になること", () => {
    const candidates = ["a", "b", "c", "d"].map(generate);

    for (const candidate of candidates) {
      if (candidate.status !== "generated") continue;
      const { problem, solution, assessment } = candidate;
      const solved = isNurikabeSolved(problem, {
        width: problem.width,
        height: problem.height,
        cells: solution.map((island) => (island ? "island" : "sea")),
      });
      const analysis = analyzeNurikabeDifficulty(problem);

      expect(solved).toBe(true);
      expect(analysis.status).toBe("analyzed");
      expect(assessNurikabeDifficulty(analysis)).toEqual(assessment);
    }
    expect(candidates.some(({ status }) => status === "generated")).toBe(true);
  });
});
