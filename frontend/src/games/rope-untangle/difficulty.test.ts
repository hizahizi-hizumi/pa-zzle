import { difficultyLevels } from "@/games/difficulty";
import {
  assessRopeUntangleDifficulty,
  ropeUntangleLevelCombinations,
} from "@/games/rope-untangle/difficulty";
import { analyzeRopeUntangleDifficulty } from "@/games/rope-untangle/problem/difficulty-analysis";
import researchCases from "@/games/rope-untangle/problem/generation/research-difficulty-cases.json";
import { parseRopeUntangleArrangement } from "@/games/rope-untangle/puzzle/board-notation";

function assessBoard(text: string): string {
  const { board, ropes } = parseRopeUntangleArrangement(text);
  const assessment = assessRopeUntangleDifficulty(
    analyzeRopeUntangleDifficulty({ board, initialRopes: ropes }),
  );
  switch (assessment.status) {
    case "classified":
      return `level-${assessment.difficulty}`;
    case "out-of-range":
      return assessment.reason;
    default:
      return assessment.status;
  }
}

describe("assessRopeUntangleDifficulty", () => {
  test.each(difficultyLevels)(
    "レベル $id の条件で作った候補の分類が、評価できない候補も含めて、調査コードと同じになること",
    ({ id }) => {
      const candidates = researchCases.candidates.filter(
        ({ level }) => level === id,
      );

      const outcomes = candidates.map(({ board }) => assessBoard(board));

      expect(outcomes).toEqual(candidates.map(({ outcome }) => outcome));
    },
  );
});

describe("ropeUntangleLevelCombinations", () => {
  const pairs = difficultyLevels
    .slice(1)
    .map(({ id }, index) => [difficultyLevels[index]!.id, id] as const);

  test.each(pairs)(
    "レベル %s よりレベル %s で、先読み・どける手・動かせない端・最短手数の範囲を下げず、2手先までの試しに強くすること",
    (lower, upper) => {
      const keys = [
        "lookaheadMoveCount",
        "lookaheadByObstruction",
        "setAsideMoveCount",
        "pinnedEndCount",
        "minimumMoveCount",
      ] as const;

      const lowered = keys.filter((key) => {
        const lowerRange = ropeUntangleLevelCombinations[lower][key];
        const upperRange = ropeUntangleLevelCombinations[upper][key];
        return (
          upperRange.minimum < lowerRange.minimum ||
          upperRange.maximum < lowerRange.maximum
        );
      });

      const [lowerLimit, upperLimit] = [lower, upper].map(
        (id) =>
          ropeUntangleLevelCombinations[id].twoMoveTrialSolvedShareLimit ?? 1,
      );

      expect(lowered).toEqual([]);
      expect(upperLimit).toBeLessThanOrEqual(lowerLimit!);
    },
  );
});
