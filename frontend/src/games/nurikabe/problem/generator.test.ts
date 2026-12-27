import { assessNurikabeDifficulty } from "@/games/nurikabe/difficulty";
import { analyzeNurikabeDifficulty } from "@/games/nurikabe/problem/difficulty-analysis";
import {
  generateNurikabeCandidate,
  nurikabeCandidateConditions,
} from "@/games/nurikabe/problem/generator";
import { isNurikabeSolved } from "@/games/nurikabe/puzzle/rules";
import { createProblemSeededRandom } from "@/games/problem-seed";

describe("nurikabeCandidateConditions", () => {
  test("盤 6・7・8・9・10・12 と、庭の大きさの上限3通り・伸ばす確率2通りの組を並べること", () => {
    const sizes = new Set(nurikabeCandidateConditions.map(({ size }) => size));

    expect(nurikabeCandidateConditions).toHaveLength(36);
    expect([...sizes]).toEqual([6, 7, 8, 9, 10, 12]);
  });
});

describe("generateNurikabeCandidate", () => {
  const conditions = { size: 7, islandSizeLimit: 4, growProbability: 0.85 };

  // 答えの盤面作り・直し・磨きの、壁のつながり・庭の上限・2×2 の壁の確かめを1つずつ外した実装が、どれもこの候補で落ちる。
  function generate() {
    const candidate = generateNurikabeCandidate(
      conditions,
      createProblemSeededRandom("f"),
    );
    if (candidate.status === "failed") {
      throw new Error("Nurikabe test candidate was not generated");
    }
    return candidate;
  }

  const candidate = generate();

  test("同じ乱数の列から同じ候補を作ること", () => {
    const regenerated = generate();

    expect(regenerated).toEqual(candidate);
  });

  test("作った答えの盤面が、ルールを満たし、庭を上限の広さに収めること", () => {
    const { problem, solution } = candidate;
    const solved = isNurikabeSolved(problem, {
      width: problem.width,
      height: problem.height,
      cells: solution.map((island) => (island ? "island" : "sea")),
    });
    const maximumClue = Math.max(...problem.clues.map((clue) => clue ?? 0));

    expect(solved).toBe(true);
    expect(maximumClue).toBeLessThanOrEqual(conditions.islandSizeLimit);
  });

  test("作った問題が読むモデルで解き切れ、候補に付けた特徴と分類になること", () => {
    const { problem, assessment, features } = candidate;
    const analysis = analyzeNurikabeDifficulty(problem);
    const analyzedAssessment = assessNurikabeDifficulty(analysis);

    expect(analysis).toMatchObject({ status: "analyzed", features });
    expect(analyzedAssessment).toEqual(assessment);
  });
});
