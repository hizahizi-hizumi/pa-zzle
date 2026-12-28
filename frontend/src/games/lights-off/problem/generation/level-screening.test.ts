import { parseDifficultyLevel } from "@/games/difficulty";
import { toCellSet } from "@/games/lights-off/problem/generation/cell-set";
import { screenLightsOffCandidate } from "@/games/lights-off/problem/generation/level-screening";
import { createLightsOffReadingBoard } from "@/games/lights-off/problem/generation/reading-board";
import reference from "@/games/lights-off/problem/generation/supply-reference.json";
import { decodeLightsOffSolution } from "@/games/lights-off/problem/problem-pool";
import { listFlaggedLightsOffCells } from "@/games/lights-off/puzzle/board";

// 期待値は導入調査の調査コードが書き出した値（supply-reference.json の source）。
const screenings = reference.screenings.map(({ level, solution }) => {
  const { board, flags } = decodeLightsOffSolution(solution);
  return screenLightsOffCandidate(
    parseDifficultyLevel(String(level))!,
    createLightsOffReadingBoard(board),
    toCellSet(listFlaggedLightsOffCells(flags)),
  );
});

describe("screenLightsOffCandidate", () => {
  test("調査の候補の全部で、採るかと、採らない理由と、読む量が一致すること", () => {
    const decisions = screenings.map((screening) => {
      if (screening.status === "rejected") {
        return { reason: screening.reason };
      }
      const { stepCount, heaviestStepCost, totalCost } = screening.workload;
      return {
        reason: null,
        workload: [stepCount, heaviestStepCost, totalCost],
      };
    });

    expect(decisions).toEqual(
      reference.screenings.map(({ reason, workload }) => ({
        reason,
        ...(workload ? { workload } : {}),
      })),
    );
  });
});
