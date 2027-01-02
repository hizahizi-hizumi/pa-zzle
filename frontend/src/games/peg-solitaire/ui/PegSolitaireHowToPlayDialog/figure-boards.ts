import type { PegSolitaireBoard } from "@/games/peg-solitaire/puzzle/board";
import {
  operatePegSolitaireBoard,
  type PegSolitaireAction,
  type PegSolitaireBoardState,
} from "@/games/peg-solitaire/puzzle/board-operation";
import { parsePegSolitaireGrid } from "@/games/peg-solitaire/puzzle/grid-notation";

export type PegSolitaireFigure = {
  board: PegSolitaireBoard;
  state: PegSolitaireBoardState;
};

export type PegSolitaireHowToPlayExample = {
  figure: PegSolitaireFigure;
  /** 例で試してほしい操作。手がかりは、次の操作をする所を指す。 */
  hintActions: readonly PegSolitaireAction[];
};

function createFigure(rows: readonly string[]): PegSolitaireFigure {
  const { board, pegs } = parsePegSolitaireGrid(rows);
  return { board, state: { pegs, selectedHoleIndex: null } };
}

function press(holeIndex: number): PegSolitaireAction {
  return { type: "press", holeIndex };
}

export function operatePegSolitaireFigure(
  figure: PegSolitaireFigure,
  action: PegSolitaireAction,
): PegSolitaireFigure {
  const change = operatePegSolitaireBoard(figure.board, figure.state, action);
  return change === null ? figure : { ...figure, state: change.state };
}

export const jumpRuleExample: PegSolitaireHowToPlayExample = {
  figure: createFigure(["##..#"]),
  hintActions: [press(0), press(2)],
};

export const goalRuleExample: PegSolitaireHowToPlayExample = {
  figure: createFigure([".##.#"]),
  hintActions: [press(1), press(3), press(4), press(2)],
};

export const strandedExample: PegSolitaireHowToPlayExample = {
  figure: createFigure([".##.#"]),
  hintActions: [press(2), press(0)],
};

export const dragExample: PegSolitaireHowToPlayExample = {
  figure: createFigure([".##.."]),
  hintActions: [{ type: "drop", from: 1, to: 3 }],
};

export const goalFigure = createFigure([
  "  ...  ",
  "  #..  ",
  "..#.#..",
  "....#..",
  "...#...",
  "  ...  ",
  "  ...  ",
]);

/** 最後の1つになるまで、順に跳ぶ手。 */
export const goalActions: readonly PegSolitaireAction[] = [
  { type: "drop", from: 3, to: 15 },
  { type: "drop", from: 10, to: 24 },
  { type: "drop", from: 24, to: 22 },
  { type: "drop", from: 22, to: 8 },
];
