import { isInNumericRange } from "@/games/difficulty";
import {
  assessLightsOffDifficulty,
  lightsOffPooledTotalCosts,
} from "@/games/lights-off/difficulty";
import { analyzeLightsOffDifficulty } from "@/games/lights-off/problem/difficulty-analysis";
import {
  countCells,
  listCells,
} from "@/games/lights-off/problem/generation/cell-set";
import {
  createLightsOffReadingBoard,
  getLightsMadeByPresses,
} from "@/games/lights-off/problem/generation/reading-board";
import {
  generateLightsOffCandidate,
  listLightsOffGenerationConditions,
} from "@/games/lights-off/problem/generator";

const conditions = { size: 6, holeCount: 4, pressCount: 8 } as const;

/** ここからの候補に、採れるものが2つ以上ある。 */
const firstCandidateIndex = 930;

function generateCandidates() {
  return Array.from({ length: 60 }, (_, order) =>
    generateLightsOffCandidate("4", conditions, firstCandidateIndex + order),
  );
}

const results = generateCandidates();
const accepted = results.filter((result) => result.status === "accepted");

describe("generateLightsOffCandidate", () => {
  test("同じ候補番号から、同じ結果を返すこと", () => {
    const again = generateCandidates();

    expect(again).toEqual(results);
  });

  test("採った候補が、指定した大きさ・穴の数・押す数で、分類し直してもそのレベルになること", () => {
    const summaries = accepted.map(({ board, solution }) => {
      const readingBoard = createLightsOffReadingBoard(board);
      const litCells = listCells(
        getLightsMadeByPresses(readingBoard, solution),
      );
      const assessment = assessLightsOffDifficulty(
        analyzeLightsOffDifficulty({
          board,
          initialLights: readingBoard.footprints.map((_, cellIndex) =>
            litCells.includes(cellIndex),
          ),
        }),
      );
      return {
        size: board.size,
        holeCount: board.holeCellIndices.length,
        pressCount: countCells(solution),
        difficulty:
          assessment.status === "classified" ? assessment.difficulty : null,
        isPooled:
          assessment.status === "classified" &&
          isInNumericRange(
            assessment.features.totalCost,
            lightsOffPooledTotalCosts["4"],
          ),
      };
    });

    expect(summaries.length).toBeGreaterThan(1);
    expect(summaries).toEqual(
      accepted.map(() => ({ ...conditions, difficulty: "4", isPooled: true })),
    );
  });

  test("その数の穴を開けられない盤では、終わらずに回り続けず、置けないと返すこと", () => {
    const result = generateLightsOffCandidate(
      "5",
      { size: 6, holeCount: 9, pressCount: 7 },
      0,
    );

    expect(result).toEqual({ status: "rejected", reason: "no-layout" });
  });
});

describe("listLightsOffGenerationConditions", () => {
  test("レベルの範囲にある、大きさ・穴の数・押す数の組を全部返すこと", () => {
    const listed = listLightsOffGenerationConditions("1");

    expect(listed).toEqual(
      [3, 4, 5].map((pressCount) => ({ size: 5, holeCount: 0, pressCount })),
    );
  });
});
