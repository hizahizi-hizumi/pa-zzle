import {
  type LightUpLookaheadStall,
  traceLightUpHumanSolve,
} from "@/games/light-up/problem/generation/human-solver";
import { createLightUpReadingBoard } from "@/games/light-up/problem/generation/reading-board";
import researchCases from "@/games/light-up/problem/generation/research-difficulty-cases.json";

function formatStall({
  kind,
  depth,
  cellCount,
  candidateCount,
}: LightUpLookaheadStall): string {
  return `${kind}:${depth}:${cellCount}:${candidateCount}`;
}

describe("traceLightUpHumanSolve", () => {
  test.each(researchCases.cases)(
    "調査の読むモデルと同じ手詰まりの記録になること（$source）",
    ({ rows, stalls }) => {
      const board = createLightUpReadingBoard(rows);

      const trace = traceLightUpHumanSolve(board);

      expect(
        trace.status === "solved" ? trace.stalls.map(formatStall) : [],
      ).toEqual(stalls);
    },
  );
});

describe("traceLightUpHumanSolve の連鎖の先読みの当て方", () => {
  const chainCases = researchCases.cases.filter(({ stalls }) =>
    stalls.some((stall) => stall.startsWith("chain:")),
  );

  test.each(chainCases)(
    "深さを混ぜて全部当てると、最も浅い深さだけを当てるより手詰まりが増えないこと（$source）",
    ({ rows }) => {
      const board = createLightUpReadingBoard(rows);

      const shallowest = traceLightUpHumanSolve(board, 2, "shallowest");
      const allDepths = traceLightUpHumanSolve(board, 2, "all-depths");

      expect(allDepths.status).toBe(shallowest.status);
      if (allDepths.status === "solved" && shallowest.status === "solved") {
        expect(allDepths.stalls.length).toBeLessThanOrEqual(
          shallowest.stalls.length,
        );
        expect(allDepths.solution).toEqual(shallowest.solution);
      }
    },
  );
});
