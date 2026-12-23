import { countCells } from "@/games/tents/problem/generation/cell-set";
import {
  type TentsStall,
  tentsReadings,
  traceTentsHumanSolve,
} from "@/games/tents/problem/generation/human-solver";
import {
  createTentsReadingBoard,
  getUndecidedCells,
  toTentCells,
} from "@/games/tents/problem/generation/reading-board";
import researchCases from "@/games/tents/problem/generation/research-difficulty-cases.json";
import { parseTentsSolvedLayout } from "@/games/tents/puzzle/board";

function formatStall({
  reading,
  undecidedCellCount,
  decidedCellCount,
  usesPairing,
  matchedTentCount,
}: TentsStall): string {
  return [
    reading,
    undecidedCellCount,
    decidedCellCount,
    usesPairing ? "pairing" : "-",
    matchedTentCount,
  ].join(":");
}

describe("traceTentsHumanSolve", () => {
  const solvedCases = researchCases.cases.flatMap(({ source, rows, stalls }) =>
    stalls === undefined ? [] : [[source, rows, stalls] as const],
  );
  const stuckCases = researchCases.cases.flatMap(
    ({ source, rows, undecidedCellCount }) =>
      undecidedCellCount === undefined
        ? []
        : [[source, rows, undecidedCellCount] as const],
  );

  test.each(solvedCases)(
    "調査の読むモデルと同じ手詰まりをたどり、答えで終わること（%s）",
    (_, rows, stalls) => {
      const { board, solution } = parseTentsSolvedLayout(rows);

      const trace = traceTentsHumanSolve(createTentsReadingBoard(board));

      expect(trace.status).toBe("solved");
      expect(trace.stalls.map(formatStall)).toEqual(stalls);
      expect(trace.state.tents).toBe(toTentCells(solution));
    },
  );

  test.each(stuckCases)(
    "調査の読むモデルと同じ所で止まること（%s）",
    (_, rows, undecidedCellCount) => {
      const board = createTentsReadingBoard(parseTentsSolvedLayout(rows).board);

      const trace = traceTentsHumanSolve(board);

      expect(trace.status).toBe("stuck");
      expect(countCells(getUndecidedCells(board, trace.state))).toBe(
        undecidedCellCount,
      );
    },
  );

  const representativeCases = [
    ...new Map(
      solvedCases.map((solvedCase) => [solvedCase[1].length, solvedCase]),
    ).values(),
  ];

  test.each(representativeCases)(
    "読みを当てる順を逆にしても、答えで終わること（%s）",
    (_, rows) => {
      const { board, solution } = parseTentsSolvedLayout(rows);

      const trace = traceTentsHumanSolve(createTentsReadingBoard(board), {
        readings: tentsReadings.toReversed(),
      });

      expect(trace.state.tents).toBe(toTentCells(solution));
    },
  );

  describe("数字を満たせない盤面の場合", () => {
    const { board } = parseTentsSolvedLayout(["TA.", "...", "AT."]);
    const unsolvableBoard = createTentsReadingBoard({
      ...board,
      rowTentCounts: [0, 1, 1],
    });

    test("行き詰まりとすること", () => {
      const trace = traceTentsHumanSolve(unsolvableBoard);

      expect(trace.status).toBe("contradiction");
    });
  });
});
