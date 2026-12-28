import { chaseLightsOffRows } from "@/games/lights-off/problem/generation/row-chase";
import {
  generateLightsOffCandidate,
  listLightsOffGenerationConditions,
} from "@/games/lights-off/problem/generator";
import { listFlaggedLightsOffCells } from "@/games/lights-off/puzzle/board";
import {
  applyLightsOffPresses,
  areAllLightsOff,
} from "@/games/lights-off/puzzle/rules";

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

describe("上の段から1回追うだけで消える候補", () => {
  test("消えない向きに直して採ること", () => {
    const board = { size: conditions.size };
    const clearedResults = candidateIndices.flatMap((index) => {
      const result = generateLightsOffCandidate(conditions, index);
      if (result.status === "rejected") {
        return [];
      }
      const { solution } = result;
      const initialLights = applyLightsOffPresses(
        board,
        solution.map(() => false),
        solution,
      );
      return [areAllLightsOff(chaseLightsOffRows(board, initialLights).lights)];
    });

    expect(new Set(clearedResults)).toEqual(new Set([false]));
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
