import {
  parseTentsSolvedLayout,
  type TentsPlacement,
} from "@/games/tents/puzzle/board";
import {
  createTentsBoardView,
  type TentsBoardView,
} from "@/games/tents/session/session";

const placementByNotation: Readonly<Record<string, TentsPlacement>> = {
  A: "tent",
  g: "grass",
};

/** `answerRows` は外の数字のもとになる答えの記法（`parseTentsSolvedLayout`）。`placedRows` は見せる置き方で、草は `g`。 */
function createFigure(
  answerRows: readonly string[],
  placedRows: readonly string[] = answerRows,
): TentsBoardView {
  const { board } = parseTentsSolvedLayout(answerRows);
  return createTentsBoardView(
    board,
    Array.from(
      placedRows.join(""),
      (notation) => placementByNotation[notation] ?? null,
    ),
  );
}

export const adjacencyFigures = {
  adjacent: createFigure(["...", "TA.", "..."]),
  diagonal: createFigure(["..A", ".T.", "T.."]),
} as const;

export const spacingFigures = {
  apart: createFigure(["TA.", "...", ".AT"]),
  touching: createFigure(["TA.", "..A", "..T"]),
} as const;

export const countFigures = {
  exact: createFigure(["AT.", "..A", "..T"]),
  over: createFigure(["AT.", "..A", "T.T"], ["ATA", "...", "T.T"]),
} as const;

const goalRows = ["TA.AT", ".....", "AT..T", "..ATA", "....."] as const;

/** 上の行から順に張る。 */
const goalTentIndices = Array.from(goalRows.join("")).flatMap(
  (notation, cellIndex) => (notation === "A" ? [cellIndex] : []),
);

export const goalTentCount = goalTentIndices.length;

export function createGoalFigure(pitchedCount: number): TentsBoardView {
  const pitchedTents = goalTentIndices.slice(0, pitchedCount);
  const placedRow = Array.from(goalRows.join(""), (_, cellIndex) =>
    pitchedTents.includes(cellIndex) ? "A" : ".",
  ).join("");
  return createFigure(goalRows, [placedRow]);
}
