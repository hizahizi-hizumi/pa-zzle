import {
  assessShuttleParkingDifficulty,
  shuttleParkingDifficultyCriteria,
} from "@/games/shuttle-parking/difficulty";
import { analyzeShuttleParkingDifficulty } from "@/games/shuttle-parking/problem/difficulty-analysis";
import { growShuttleParkingProblem } from "@/games/shuttle-parking/problem/generation/growth";
import { generateShuttleParkingProblem } from "@/games/shuttle-parking/problem/generator";
import {
  assertShuttleParkingProblem,
  type ShuttleParkingProblem,
} from "@/games/shuttle-parking/problem/problem";

const LEVEL = "2";

function isOfferable(problem: ShuttleParkingProblem): boolean {
  const assessment = assessShuttleParkingDifficulty(
    problem,
    analyzeShuttleParkingDifficulty(problem),
  );
  return assessment.status === "classified" && assessment.difficulty === LEVEL;
}

describe("growShuttleParkingProblem", () => {
  const seeds = Array.from({ length: 6 }, (_, index) => `growth:${index}`);
  const generated = seeds.flatMap(
    (seed) =>
      generateShuttleParkingProblem(
        shuttleParkingDifficultyCriteria[LEVEL].generationProfile,
        seed,
      ) ?? [],
  );
  function growAll(): ShuttleParkingProblem[] {
    return seeds.flatMap(
      (seed) => growShuttleParkingProblem(LEVEL, seed) ?? [],
    );
  }
  const grown = growAll();

  test("育てる前より、レベルに合う問題が増えること", () => {
    const offerableCounts = [generated, grown].map(
      (problems) => problems.filter(isOfferable).length,
    );

    expect(offerableCounts[1]).toBeGreaterThan(offerableCounts[0]!);
  });

  test("車の置き方を変えずに、問題契約を満たす問題を作ること", () => {
    function listPlacements({ lot }: ShuttleParkingProblem) {
      return lot.cars.map(({ color: _, ...placement }) => placement);
    }

    for (const problem of grown) {
      expect(() => assertShuttleParkingProblem(problem)).not.toThrow();
    }
    expect(grown.map(listPlacements)).toEqual(generated.map(listPlacements));
  });

  test("同じ seed から同じ問題を作ること", () => {
    const again = growAll();

    expect(again).toEqual(grown);
  });
});
