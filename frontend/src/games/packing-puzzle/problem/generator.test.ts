import researchCases from "@/games/packing-puzzle/problem/generation/research-candidate-cases.json";
import {
  drawPackingPuzzleInitialRotations,
  generatePackingPuzzleCandidate,
} from "@/games/packing-puzzle/problem/generator";

function describeOutcome(
  result: ReturnType<typeof generatePackingPuzzleCandidate>,
) {
  if (result.status === "rejected") {
    return { outcome: "rejected" };
  }
  // 調査は、答えが1つでない候補の格子を残していない。
  return result.difficultyAnalysis.status === "invalid"
    ? { outcome: "invalid" }
    : { outcome: "single-solution", grid: result.grid };
}

describe("generatePackingPuzzleCandidate", () => {
  test.each(researchCases.cases)(
    "候補 $seed の採否と答えの格子が、調査の期待値と一致すること",
    ({ seed, conditions, outcome, grid }) => {
      const result = generatePackingPuzzleCandidate(seed, conditions);

      expect(describeOutcome(result)).toEqual({
        outcome,
        ...(grid !== undefined && { grid }),
      });
    },
  );

  test("切り分けられない候補は、理由を添えて退けること", () => {
    const result = generatePackingPuzzleCandidate("too-small", {
      rowCount: 3,
      columnCount: 3,
      closedCellCount: 2,
      holeCount: 0,
    });

    expect(result).toEqual({ status: "rejected", reason: "no-dissection" });
  });
});

describe("drawPackingPuzzleInitialRotations", () => {
  const grid = "AAAB#/AABBB/CC##D/CCDDD";

  test("同じ格子からは、いつも同じ向きを引くこと", () => {
    const first = drawPackingPuzzleInitialRotations(grid);
    const second = drawPackingPuzzleInitialRotations(grid);

    expect(second).toEqual(first);
  });

  test("違って見える向きの範囲で引き、回さずに解ける向きにしないこと", () => {
    const rotationsList = researchCases.cases.flatMap((researchCase) =>
      researchCase.grid === undefined
        ? []
        : [drawPackingPuzzleInitialRotations(researchCase.grid)],
    );

    expect(
      rotationsList.filter((rotations) =>
        rotations.every((rotation) => rotation === 0),
      ),
    ).toEqual([]);
    expect(Math.max(...rotationsList.flat())).toBe(3);
  });

  test("回せるピースが無い格子を拒否すること", () => {
    const act = () => drawPackingPuzzleInitialRotations("AA/AA");

    expect(act).toThrow(RangeError);
  });
});
