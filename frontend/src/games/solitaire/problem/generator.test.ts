import { generateSolitaireProblem } from "@/games/solitaire/problem/generator";
import {
  assertSolitaireProblem,
  createSolitaireProblemIdentity,
  type SolitaireProblem,
  type SolitaireProblemIdentity,
} from "@/games/solitaire/problem/problem";

// 候補番号 0 の配り方。問題集の項目はこの配り方を前提にするので、配り方が変わったら生成器の版を上げる。
const candidateZeroProblem: SolitaireProblem = {
  columns: [
    [46],
    [8, 6],
    [37, 18, 48],
    [50, 4, 22, 12],
    [31, 21, 38, 16, 26],
    [7, 19, 1, 24, 17, 2],
    [49, 47, 41, 14, 51, 28, 20],
  ],
  stock: [
    32, 13, 3, 23, 42, 11, 35, 30, 45, 39, 40, 36, 33, 15, 9, 10, 5, 29, 27, 34,
    43, 0, 44, 25,
  ],
};

describe("generateSolitaireProblem", () => {
  const identity = createSolitaireProblemIdentity("0");
  const otherIdentity = createSolitaireProblemIdentity("1");
  const largeIdentity = createSolitaireProblemIdentity("12345");

  test("候補番号の文字列を種に52枚を並べ、左の列から1〜7枚、残りを山札に配り、identity をそのまま返すこと", () => {
    const generated = generateSolitaireProblem(identity);

    expect(generated).toEqual({ problem: candidateZeroProblem, identity });
  });

  test("別の候補番号では別の配り方になること", () => {
    const generated = generateSolitaireProblem(otherIdentity);

    expect(generated.problem).not.toEqual(candidateZeroProblem);
  });

  test("列に1〜7枚と山札24枚で52枚を1回ずつ配ること", () => {
    const generated = generateSolitaireProblem(largeIdentity);

    expect(() => assertSolitaireProblem(generated.problem)).not.toThrow();
  });

  const invalidIdentities = [
    ["候補番号でない seed", { ...identity, seed: "abc" }, RangeError],
    ["別の版", { ...identity, generatorVersion: "1" }, Error],
  ] as const;

  test.each(invalidIdentities)(
    "%sの identity を拒否すること",
    (_, invalidIdentity, error) => {
      const act = () =>
        generateSolitaireProblem(invalidIdentity as SolitaireProblemIdentity);

      expect(act).toThrow(error);
    },
  );
});
