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

  test("読みを当てる順を逆にしても、同じ答えになること", () => {
    const boards = solvedCases.map(([, rows]) =>
      createTentsReadingBoard(parseTentsSolvedLayout(rows).board),
    );

    const states = boards.map(
      (board) =>
        traceTentsHumanSolve(board, { readings: tentsReadings.toReversed() })
          .state.tents,
    );

    expect(states).toEqual(
      boards.map((board) => traceTentsHumanSolve(board).state.tents),
    );
  });

  test("数字を満たせない盤面を行き詰まりとすること", () => {
    const { board } = parseTentsSolvedLayout(["TA.", "...", "AT."]);

    const trace = traceTentsHumanSolve(
      createTentsReadingBoard({ ...board, rowTentCounts: [0, 1, 1] }),
    );

    expect(trace.status).toBe("contradiction");
  });
});
