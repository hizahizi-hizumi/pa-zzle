import { findShuttleParkingMinimumBays } from "@/games/shuttle-parking/problem/generation/state-game";
import {
  generateShuttleParkingCandidate,
  generateShuttleParkingCandidateResult,
  listShuttleParkingGenerationMismatches,
  SHUTTLE_PARKING_CAR_COUNT,
  SHUTTLE_PARKING_OPENINGS,
} from "@/games/shuttle-parking/problem/generator";
import { assertShuttleParkingProblem } from "@/games/shuttle-parking/problem/problem";
import { listShuttleParkingCarExitSides } from "@/games/shuttle-parking/puzzle/lot";

const conditions = [
  { size: 8, opening: "adjacent2" },
  { size: 8, opening: "one" },
] as const;

describe("generateShuttleParkingCandidate", () => {
  describe.each(conditions)(
    "$size×$size・出口 $opening の場合",
    (condition) => {
      const candidates = Array.from({ length: 20 }, (_, index) =>
        generateShuttleParkingCandidate(condition, `generator-test:${index}`),
      ).filter((problem) => problem !== null);

      test("同じ seed から同じ問題を作ること", () => {
        const first = generateShuttleParkingCandidate(condition, "same-seed");

        const second = generateShuttleParkingCandidate(condition, "same-seed");

        expect(second).toEqual(first);
      });

      test("生成条件どおりの、問題契約を満たす問題を作ること", () => {
        expect(candidates.length).toBeGreaterThan(10);
        for (const problem of candidates) {
          expect(() => assertShuttleParkingProblem(problem)).not.toThrow();
          expect(problem.lot.size).toBe(condition.size);
          expect(problem.lot.openSides).toEqual(
            SHUTTLE_PARKING_OPENINGS[condition.opening],
          );
          expect(problem.lot.cars).toHaveLength(SHUTTLE_PARKING_CAR_COUNT);
        }
      });

      test("開いた辺ごとに、その辺へ向かう車を1台以上置くこと", () => {
        for (const problem of candidates) {
          const usedSides = new Set(
            problem.lot.cars.flatMap((car) =>
              listShuttleParkingCarExitSides(problem.lot, car),
            ),
          );

          expect([...usedSides].sort()).toEqual(
            [...problem.lot.openSides].sort(),
          );
        }
      });

      test("待機枠を解ける最小の数（2〜4）にすること", () => {
        const bays = candidates.map((problem) => [
          problem.bayCount,
          findShuttleParkingMinimumBays(problem),
        ]);

        for (const [bayCount, minimum] of bays) {
          expect(bayCount).toBe(minimum);
          expect(bayCount).toBeGreaterThanOrEqual(2);
          expect(bayCount).toBeLessThanOrEqual(4);
        }
      });
    },
  );
});

describe("generateShuttleParkingCandidateResult", () => {
  test("作れた候補は generateShuttleParkingCandidate と同じ問題になること", () => {
    const condition = { size: 8, opening: "adjacent2" } as const;
    const results = Array.from({ length: 30 }, (_, index) =>
      generateShuttleParkingCandidateResult(condition, `result:${index}`),
    );

    results.forEach((result, index) => {
      expect(result.status === "generated" ? result.problem : null).toEqual(
        generateShuttleParkingCandidate(condition, `result:${index}`),
      );
    });
  });
});

describe("listShuttleParkingGenerationMismatches", () => {
  const generated = generateShuttleParkingCandidate(
    { size: 8, opening: "adjacent2" },
    "mismatch:0",
  )!;

  test("生成した候補には生成条件の外のわけが無いこと", () => {
    expect(listShuttleParkingGenerationMismatches(generated)).toEqual([]);
  });

  test.each([
    [
      "車の台数が違う",
      {
        ...generated,
        lot: { ...generated.lot, cars: generated.lot.cars.slice(1) },
      },
    ],
    [
      "生成しない出口の辺",
      { ...generated, lot: { ...generated.lot, openSides: ["left"] } },
    ],
    [
      "解ける最小でない待機枠",
      { ...generated, bayCount: generated.bayCount + 1 },
    ],
  ] as const)("%s問題を生成条件の外とすること", (_, problem) => {
    expect(
      listShuttleParkingGenerationMismatches(problem as typeof generated),
    ).not.toEqual([]);
  });

  test("向かう車の無い出口を持つ問題を生成条件の外とすること", () => {
    const verticalOnly = {
      ...generated,
      lot: {
        ...generated.lot,
        cars: generated.lot.cars.map((car) => ({
          ...car,
          orientation: "vertical" as const,
        })),
      },
    };

    expect(listShuttleParkingGenerationMismatches(verticalOnly)).toContain(
      "向かう車の無い出口",
    );
  });
});
