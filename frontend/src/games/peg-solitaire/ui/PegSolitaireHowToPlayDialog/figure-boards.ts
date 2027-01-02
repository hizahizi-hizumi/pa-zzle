import {
  findPegSolitaireHole,
  type PegSolitaireBoard,
} from "@/games/peg-solitaire/puzzle/board";
import {
  operatePegSolitaireBoard,
  type PegSolitaireAction,
  type PegSolitaireBoardState,
} from "@/games/peg-solitaire/puzzle/board-operation";
import { parsePegSolitaireGrid } from "@/games/peg-solitaire/puzzle/grid-notation";
import { findPegSolitaireJump } from "@/games/peg-solitaire/puzzle/rules";

export type PegSolitaireFigure = {
  board: PegSolitaireBoard;
  state: PegSolitaireBoardState;
};

export type PegSolitaireHowToPlayExample = {
  figure: PegSolitaireFigure;
  /** 例で見せる操作。手がかりは、次の操作をする所を指す。 */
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

/** 左下のペグは、上のペグを越えて跳べる。斜めへと、間にペグの無い右へは跳べない。上の段のペグは、跳んだ後の盤を行き詰まらせない。 */
export const jumpRuleExample: PegSolitaireHowToPlayExample = {
  figure: createFigure([".#.", "##.", "#.."]),
  hintActions: [press(6), press(0)],
};

const jumpTargetOffsets = [-2, 0, 2].flatMap((row) =>
  [-2, 0, 2].map((column) => ({ row, column })),
);

/** ペグの2つ先の空いた穴ごとに、そのペグが跳べるか。 */
export function listPegSolitaireJumpTargets(
  { board, state: { pegs } }: PegSolitaireFigure,
  from: number,
): ReadonlyMap<number, boolean> {
  const start = board.holes[from]!;
  return new Map(
    jumpTargetOffsets.flatMap((offset) => {
      const to = findPegSolitaireHole(board, {
        row: start.row + offset.row,
        column: start.column + offset.column,
      });
      return to === null || pegs[to]
        ? []
        : [[to, findPegSolitaireJump(board, pegs, from, to) !== null] as const];
    }),
  );
}

/** 次の2つは、同じ並びから違うペグを跳ばす。 */
export const connectedExample: PegSolitaireHowToPlayExample = {
  figure: createFigure([".##.#"]),
  hintActions: [
    { type: "drop", from: 1, to: 3 },
    { type: "drop", from: 4, to: 2 },
  ],
};

export const strandedExample: PegSolitaireHowToPlayExample = {
  figure: createFigure([".##.#"]),
  hintActions: [{ type: "drop", from: 2, to: 0 }],
};

export const stuckFigure = createFigure(["#...#"]);

export const pressExample: PegSolitaireHowToPlayExample = {
  figure: createFigure(["##.."]),
  hintActions: [press(0), press(2)],
};

export const dragExample: PegSolitaireHowToPlayExample = {
  figure: createFigure(["##.."]),
  hintActions: [{ type: "drop", from: 0, to: 2 }],
};

export const goalFigure = createFigure([
  "  ...  ",
  "  .#.  ",
  "....#..",
  ".....#.",
  ".....#.",
  "  ...  ",
  "  ...  ",
]);

/** 最後の1つになるまで、順に跳ぶ手。 */
export const goalActions: readonly PegSolitaireAction[] = [
  { type: "drop", from: 25, to: 11 },
  { type: "drop", from: 11, to: 9 },
  { type: "drop", from: 4, to: 16 },
];
