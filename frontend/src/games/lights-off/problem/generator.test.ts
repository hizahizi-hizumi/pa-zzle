import {
  generateLightsOffCandidate,
  listLightsOffGenerationConditions,
} from "@/games/lights-off/problem/generator";
import { listFlaggedLightsOffCells } from "@/games/lights-off/puzzle/board";

const conditions = { size: 6, pressCount: 4 } as const;
const candidateIndices = Array.from({ length: 20 }, (_, index) => index);

describe("generateLightsOffCandidate", () => {
  test("同じ候補番号から、同じ結果を返すこと", () => {
    const [first, second] = [0, 1].map(() =>
      candidateIndices.map((index) =>
        generateLightsOffCandidate(conditions, index),
      ),
    );

    expect(second).toEqual(first);
  });

  test("採った候補の答えが、指定した数のマスを押すこと", () => {
    const pressCounts = candidateIndices.flatMap((index) => {
      const result = generateLightsOffCandidate(conditions, index);
      return result.status === "accepted"
        ? [listFlaggedLightsOffCells(result.solution).length]
        : [];
    });

    expect(new Set(pressCounts)).toEqual(new Set([4]));
  });
});

describe("listLightsOffGenerationConditions", () => {
  test("レベルの範囲にある、大きさと押す数の組を全部返すこと", () => {
    const listed = listLightsOffGenerationConditions("2");

    expect(listed).toEqual([
      { size: 5, pressCount: 4 },
      { size: 5, pressCount: 5 },
      { size: 6, pressCount: 4 },
      { size: 6, pressCount: 5 },
    ]);
  });
});
