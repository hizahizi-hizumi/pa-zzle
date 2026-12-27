import { difficultyLevels } from "@/games/difficulty";
import { shuttleParkingDifficultyCriteria } from "@/games/shuttle-parking/difficulty";
import { generateShuttleParkingProblem } from "@/games/shuttle-parking/problem/generator";
import { assertShuttleParkingProblem } from "@/games/shuttle-parking/problem/problem";
import { createShuttleParkingClearability } from "@/games/shuttle-parking/puzzle/clearability";
import { createShuttleParkingInitialState } from "@/games/shuttle-parking/puzzle/rules";

describe("generateShuttleParkingProblem", () => {
  const { generationProfile: smallProfile } =
    shuttleParkingDifficultyCriteria["1"];

  test("同じ seed から同じ問題を作ること", () => {
    const first = generateShuttleParkingProblem(smallProfile, "same-seed");

    const second = generateShuttleParkingProblem(smallProfile, "same-seed");

    expect(second).toEqual(first);
  });

  describe.each(difficultyLevels.map(({ id }) => id))(
    "レベル%sの規模の場合",
    (level) => {
      const { generationProfile } = shuttleParkingDifficultyCriteria[level];
      const { size, carCount, colorCount } = generationProfile;

      test("規模どおりの、問題契約を満たす問題を作ること", () => {
        const problems = generateProblems(generationProfile, 2);

        for (const problem of problems) {
          const { cars } = problem.lot;
          expect(() => assertShuttleParkingProblem(problem)).not.toThrow();
          expect(problem.lot.size).toBe(size);
          expect(cars.length).toBeGreaterThanOrEqual(carCount.minimum);
          expect(cars.length).toBeLessThanOrEqual(carCount.maximum);
          expect(new Set(cars.map(({ color }) => color)).size).toBe(colorCount);
        }
      });
    },
  );

  test("作った問題は、どれも全員を送り出せること", () => {
    const problems = generateProblems(smallProfile, 30);

    const unsolvable = problems.filter(
      (problem) =>
        !createShuttleParkingClearability(problem).canClear(
          createShuttleParkingInitialState(problem),
        ),
    );

    expect(unsolvable).toEqual([]);
  });
});

function generateProblems(
  profile: Parameters<typeof generateShuttleParkingProblem>[0],
  count: number,
) {
  const problems = [];
  for (let index = 0; problems.length < count; index += 1) {
    const problem = generateShuttleParkingProblem(profile, `test:${index}`);
    if (problem) problems.push(problem);
  }
  return problems;
}
