import { _private, createProblemId, isProblemId } from "./problem-id";

const { canonicalizeProblemIdentity } = _private;

const identity = {
  generatorVersion: "1",
  seed: "ms-pool-1-9x9-9-2",
  conditions: { rows: 9, columns: 9, mineCount: 9 },
  generationAttempt: 1,
};

describe("isProblemId", () => {
  test.each([
    ["作った問題 ID", createProblemId(identity), true],
    ["使わない文字のあるもの", "012345678w", false],
    ["短いもの", "012345678", false],
    ["長いもの", "01234567890", false],
  ])("%sを見分けること", (_name, value, expected) => {
    const isId = isProblemId(value);

    expect(isId).toBe(expected);
  });
});

describe("canonicalizeProblemIdentity", () => {
  describe("キーの順序だけが違う identity", () => {
    const reordered = {
      generationAttempt: 1,
      conditions: { mineCount: 9, columns: 9, rows: 9 },
      seed: "ms-pool-1-9x9-9-2",
      generatorVersion: "1",
    };

    test("同じ文字列にすること", () => {
      const canonical = canonicalizeProblemIdentity(reordered);
      const baseline = canonicalizeProblemIdentity(identity);

      expect(canonical).toBe(baseline);
    });
  });

  describe("値が undefined のキーを持つ identity", () => {
    const withUndefined = { ...identity, removedCondition: undefined };

    test("そのキーが無い identity と同じ文字列にすること", () => {
      const canonical = canonicalizeProblemIdentity(withUndefined);
      const baseline = canonicalizeProblemIdentity(identity);

      expect(canonical).toBe(baseline);
    });
  });

  describe("JSON で表せない値を含む identity", () => {
    const withFunction = { ...identity, seed: () => "seed" };

    test("拒否すること", () => {
      const act = () => canonicalizeProblemIdentity(withFunction);

      expect(act).toThrow(TypeError);
    });
  });
});

describe("createProblemId", () => {
  test("0-9a-v の10桁にすること", () => {
    const problemId = createProblemId(identity);

    expect(problemId).toMatch(/^[0-9a-v]{10}$/);
  });

  describe("記録へ保存して読み戻した identity", () => {
    const recorded = JSON.parse(JSON.stringify(identity)) as Record<
      string,
      unknown
    >;

    test("元の identity と同じ問題IDにすること", () => {
      const problemId = createProblemId(recorded);
      const baselineId = createProblemId(identity);

      expect(problemId).toBe(baselineId);
    });
  });

  const differentIdentities = [
    ["seed が違う", { ...identity, seed: "ms-pool-1-9x9-9-3" }],
    ["生成器の版が違う", { ...identity, generatorVersion: "2" }],
    [
      "生成条件が違う",
      { ...identity, conditions: { ...identity.conditions, mineCount: 10 } },
    ],
    ["生成試行が違う", { ...identity, generationAttempt: 2 }],
  ] as const;

  test.each(differentIdentities)(
    "%s identity には別の問題IDにすること",
    (_, different) => {
      const problemId = createProblemId(different);
      const baselineId = createProblemId(identity);

      expect(problemId).not.toBe(baselineId);
    },
  );
});
