import {
  isCurrentSkyscrapersProblemIdentity,
  isSkyscrapersRecordedProblemIdentity,
  isSkyscrapersSolveWorkload,
  SKYSCRAPERS_GENERATOR_VERSION,
  type SkyscrapersProblemIdentity,
} from "@/games/skyscrapers/problem/problem";

const identity: SkyscrapersProblemIdentity = {
  generatorVersion: SKYSCRAPERS_GENERATOR_VERSION,
  seed: "1000104",
  conditions: {
    size: 4,
    readingWeightLimit: 4,
    crossCheckRounds: 0,
    clueKeepRatio: 0.4,
  },
};

function withConditions(overrides: Record<string, unknown>) {
  return { ...identity, conditions: { ...identity.conditions, ...overrides } };
}

describe("isCurrentSkyscrapersProblemIdentity", () => {
  const cases = [
    ["今の版の identity", identity, true],
    ["提供しない大きさの盤面", withConditions({ size: 8 }), false],
    [
      "定めていない並びの上限",
      withConditions({ readingWeightLimit: 5 }),
      false,
    ],
    ["違う版", { ...identity, generatorVersion: "0" }, false],
    ["生成条件の無い値", { ...identity, conditions: null }, false],
  ] as const;

  test.each(cases)("%s を判定すること", (_, value, expected) => {
    const result = isCurrentSkyscrapersProblemIdentity(value);

    expect(result).toBe(expected);
  });
});

describe("isSkyscrapersRecordedProblemIdentity", () => {
  test("前の版の identity は、生成条件を問わず記録として読むこと", () => {
    const result = isSkyscrapersRecordedProblemIdentity({
      generatorVersion: "0",
      seed: "1",
      conditions: {},
    });

    expect(result).toBe(true);
  });
});

describe("isSkyscrapersSolveWorkload", () => {
  const workload = {
    buildingCount: 16,
    lightStallCount: 3,
    heavyStallCount: 0,
    crossCheckCount: 0,
  };
  const cases = [
    ["作業の量", workload, true],
    ["建てるビルの無い値", { ...workload, buildingCount: 0 }, false],
    ["負の手詰まり", { ...workload, heavyStallCount: -1 }, false],
    ["突き合わせの数の無い値", { ...workload, crossCheckCount: null }, false],
  ] as const;

  test.each(cases)("%s を判定すること", (_, value, expected) => {
    const result = isSkyscrapersSolveWorkload(value);

    expect(result).toBe(expected);
  });
});
