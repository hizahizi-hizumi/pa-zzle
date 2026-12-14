import {
  createProblemSeed,
  createProblemSeededRandom,
  pickProblemValue,
  shuffleProblemValues,
} from "@/games/problem-seed";

describe("createProblemSeed", () => {
  test("32桁の16進数として問題を識別できるseedを生成すること", () => {
    const seed = createProblemSeed();

    expect(seed).toMatch(/^[0-9a-f]{32}$/);
  });
});

describe("createProblemSeededRandom", () => {
  const seed = "same-source";

  test("同じ入力から同じ乱数列を再現すること", () => {
    const firstRandom = createProblemSeededRandom(seed);
    const secondRandom = createProblemSeededRandom(seed);
    const first = Array.from({ length: 5 }, () => firstRandom());
    const second = Array.from({ length: 5 }, () => secondRandom());

    expect(second).toEqual(first);
  });
});

describe("pickProblemValue", () => {
  describe("空の配列の場合", () => {
    function random() {
      return 0;
    }

    test("空の配列からの選択を拒否すること", () => {
      const act = () => pickProblemValue([], random);

      expect(act).toThrow(RangeError);
    });
  });

  describe("空でない配列の場合", () => {
    const values = [1, 2, 3] as const;
    function random() {
      return 0.5;
    }

    test("乱数に対応する値を選ぶこと", () => {
      const value = pickProblemValue(values, random);

      expect(value).toBe(2);
    });
  });
});

describe("shuffleProblemValues", () => {
  const values = [1, 2, 3, 4, 5] as const;
  const seed = "shuffle-source";
  const original = [...values];
  let firstRandom: ReturnType<typeof createProblemSeededRandom>;
  let secondRandom: ReturnType<typeof createProblemSeededRandom>;

  beforeEach(() => {
    firstRandom = createProblemSeededRandom(seed);
    secondRandom = createProblemSeededRandom(seed);
  });

  test("同じ乱数列から同じ並びを再現すること", () => {
    const first = shuffleProblemValues(values, firstRandom);
    const second = shuffleProblemValues(values, secondRandom);

    expect(second).toEqual(first);
  });

  test("入力配列を変更しないこと", () => {
    shuffleProblemValues(values, firstRandom);

    expect(values).toEqual(original);
  });
});
