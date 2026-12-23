import {
  assessPackingPuzzleDifficulty,
  listPackingPuzzleCandidateConditions,
  type PackingPuzzleDifficulty,
} from "@/games/packing-puzzle/difficulty";
import researchCases from "@/games/packing-puzzle/problem/generation/research-difficulty-cases.json";
import {
  drawPackingPuzzleInitialRotations,
  generatePackingPuzzleCandidate,
} from "@/games/packing-puzzle/problem/generator";

function generate(level: string, candidateNumber: number, seed: string) {
  const conditions = listPackingPuzzleCandidateConditions(
    level as PackingPuzzleDifficulty,
  );
  return generatePackingPuzzleCandidate(
    seed,
    conditions[candidateNumber % conditions.length]!,
  );
}

describe("generatePackingPuzzleCandidate", () => {
  test("調査の期待値と、候補ごとの採否・レベル・答えの格子が一致すること", () => {
    const results = researchCases.cases.map(
      ({ level, candidateNumber, seed }) => {
        const result = generate(level, candidateNumber, seed);
        if (result.status === "rejected") {
          return { seed, outcome: result.status };
        }
        const assessment = assessPackingPuzzleDifficulty(
          result.difficultyAnalysis,
        );
        return {
          seed,
          outcome:
            assessment.status === "classified"
              ? `level-${assessment.difficulty}`
              : assessment.status,
          // 調査は、答えが1つでない候補の格子を残していない。
          ...(assessment.status !== "invalid" && { grid: result.grid }),
        };
      },
    );

    expect(results).toEqual(
      researchCases.cases.map(({ seed, outcome, grid }) => ({
        seed,
        outcome,
        ...(grid !== undefined && { grid }),
      })),
    );
  });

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
