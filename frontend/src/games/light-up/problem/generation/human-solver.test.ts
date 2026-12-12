import {
  type LightUpLookaheadStall,
  summarizeLightUpLookaheads,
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
    "調査の読むモデルと同じ手詰まりと解き始めの量になること（$source）",
    ({ rows, features, stalls }) => {
      const board = createLightUpReadingBoard(rows);

      const trace = traceLightUpHumanSolve(board);

      expect(trace.status).toBe(features.status);
      if (trace.status !== "solved") {
        return;
      }
      expect({
        stalls: trace.stalls.map(formatStall),
        bulbCount: trace.solution.reduce((sum, bulb) => sum + bulb, 0),
        entryRatio: trace.entryRatio,
        firstStallDecidedRatio: trace.firstStallDecidedRatio,
      }).toEqual({
        stalls,
        bulbCount: features.bulbCount,
        entryRatio: expect.closeTo(features.entryRatio, 12),
        firstStallDecidedRatio: expect.closeTo(
          features.firstStallDecidedRatio,
          12,
        ),
      });
    },
  );
});

describe("summarizeLightUpLookaheads", () => {
  test.each(researchCases.cases)(
    "調査と同じ読みの量になること（$source）",
    ({ rows, features }) => {
      const trace = traceLightUpHumanSolve(createLightUpReadingBoard(rows));
      const stalls = trace.status === "solved" ? trace.stalls : [];

      const summary = summarizeLightUpLookaheads(stalls);

      expect(summary).toMatchObject({
        lookaheadStallCount: features.lookaheadStallCount,
        clueLookaheadStallCount: features.clueLookaheadStallCount,
        lightLookaheadStallCount: features.lightLookaheadStallCount,
        chainStallCount: features.chainStallCount,
        deepChainStallCount: features.deepChainStallCount,
        deepestChainDepth: features.deepestChainDepth,
      });
    },
  );
});
