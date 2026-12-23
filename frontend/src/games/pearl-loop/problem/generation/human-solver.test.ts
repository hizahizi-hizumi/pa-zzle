import { hasEdge } from "@/games/pearl-loop/problem/generation/edge-set";
import {
  expertReadings,
  findSolutionByReading,
  listLookaheadStages,
  measureHeadLookahead,
  measureLookaheadDepth,
  provesUniqueSolution,
} from "@/games/pearl-loop/problem/generation/human-solver";
import { createReadingBoard } from "@/games/pearl-loop/problem/generation/reading-board";
import researchCases from "@/games/pearl-loop/problem/generation/research-difficulty-cases.json";
import supplyCases from "@/games/pearl-loop/problem/generation/research-supply-cases.json";
import { parsePearlLoopBoard } from "@/games/pearl-loop/puzzle/board";
import { createEmptyPearlLoopEdgeStates } from "@/games/pearl-loop/puzzle/edge-state";
import { isPearlLoopSolved } from "@/games/pearl-loop/puzzle/rules";

const analyzedCases = researchCases.cases.flatMap(({ seed, rows, f }) =>
  rows && f ? [{ seed, rows, f }] : [],
);

/** 調査コードは、調べる深さの上限までに解けないことを 99 で表す。 */
const UNREACHED = 99;

describe("読むモデル", () => {
  test.each(analyzedCases)(
    "先読みの段と、分類に使わない深さも調査コードと同じになること（候補番号 $seed）",
    ({ rows, f }) => {
      const board = createReadingBoard(parsePearlLoopBoard(rows));

      const stages = listLookaheadStages(board, expertReadings, 4);
      const pairHead = measureHeadLookahead(board, expertReadings, [
        "loop",
        "pair",
      ]);
      const loopBlindDepth =
        f.dx === 0 ? 0 : measureLookaheadDepth(board, expertReadings, false);

      expect({
        stages: stages?.map((stage) => [
          stage.depth,
          stage.usefulCount,
          stage.undecidedCount,
          stage.heldEdgeCount,
        ]),
        dm: pairHead?.depth ?? UNREACHED,
        Tm: pairHead?.stageCount ?? UNREACHED,
        dl: loopBlindDepth ?? UNREACHED,
      }).toEqual({ stages: f.stages, dm: f.dm, Tm: f.Tm, dl: f.dl });
    },
  );

  test("読みで求めた答えが、プレイ側の判定でクリアになること", () => {
    const solved = analyzedCases.map(({ rows }) => {
      const board = parsePearlLoopBoard(rows);
      const solution = findSolutionByReading(createReadingBoard(board));
      return isPearlLoopSolved(
        board,
        createEmptyPearlLoopEdgeStates(board).map((_, edge) =>
          solution !== null && hasEdge(solution, edge) ? "thread" : null,
        ),
      );
    });

    expect(solved).toEqual(analyzedCases.map(() => true));
  });
});

describe("provesUniqueSolution", () => {
  const ambiguousCases = supplyCases.counts.filter(({ count }) => count > 1);

  test.each(ambiguousCases)(
    "答えが2つ以上ある盤面を、答えが1つとみなさないこと（$rows）",
    ({ rows }) => {
      const board = createReadingBoard(parsePearlLoopBoard(rows));

      const proven = provesUniqueSolution(board, expertReadings, {
        lookaheadDepth: 4,
      });

      expect(proven).toBe(false);
    },
  );
});
