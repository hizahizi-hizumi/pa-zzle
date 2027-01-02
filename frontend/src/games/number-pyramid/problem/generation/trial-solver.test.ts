import { referenceProblems } from "@/games/number-pyramid/problem/generation/reference-problems.test-support";
import { tryNumberPyramidDigits } from "@/games/number-pyramid/problem/generation/trial-solver";

const ascendingDigits = [1, 2, 3, 4, 5, 6, 7, 8, 9];

describe("tryNumberPyramidDigits", () => {
  test.each([
    ["小さい数", ascendingDigits, "trialUp"],
    ["大きい数", ascendingDigits.toReversed(), "trialDown"],
  ] as const)(
    "%sから試すとき、戻した回数が調査の期待値と全問で一致すること",
    (_, digits, key) => {
      const failedTrialCounts = referenceProblems.map(
        ({ clues }) => tryNumberPyramidDigits(clues, digits).failedTrialCount,
      );

      expect(failedTrialCounts).toEqual(
        referenceProblems.map(({ expected }) => expected[key]),
      );
    },
  );
});
