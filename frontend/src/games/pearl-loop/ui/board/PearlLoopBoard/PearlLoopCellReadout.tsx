import type {
  PearlLoopBoard,
  PearlLoopPearl,
} from "@/games/pearl-loop/puzzle/board";
import type {
  PearlLoopEdgeState,
  PearlLoopEdgeStates,
} from "@/games/pearl-loop/puzzle/edge-state";
import {
  findPearlLoopEdgeToward,
  getPearlLoopCellPosition,
  type PearlLoopDirection,
  pearlLoopDirections,
} from "@/games/pearl-loop/puzzle/grid";
import type { PearlLoopPearlState } from "@/games/pearl-loop/puzzle/pearls";
import type { PearlLoopBoardStatus } from "@/games/pearl-loop/puzzle/rules";

type PearlLoopCellReadoutProps = {
  board: PearlLoopBoard;
  edgeStates: PearlLoopEdgeStates;
  status: PearlLoopBoardStatus;
  focusedCell: number;
  onFocusCell: (cell: number) => void;
  onBlurCell: () => void;
};

const pearlLabels = {
  white: "白い真珠",
  black: "黒い真珠",
} as const satisfies Record<PearlLoopPearl, string>;

const pearlStateLabels = {
  pending: null,
  satisfied: "決まりに合う",
  broken: "決まりに合わない",
} as const satisfies Record<PearlLoopPearlState, string | null>;

const directionLabels = {
  up: "上",
  right: "右",
  down: "下",
  left: "左",
} as const satisfies Record<PearlLoopDirection, string>;

const edgeStateLabels = {
  thread: "糸",
  cross: "×",
} as const satisfies Record<Exclude<PearlLoopEdgeState, null>, string>;

function describeCell(
  board: PearlLoopBoard,
  edgeStates: PearlLoopEdgeStates,
  status: PearlLoopBoardStatus,
  cell: number,
): string {
  const { row, column } = getPearlLoopCellPosition(board, cell);
  const pearl = board.pearls[cell] ?? null;
  const pearlState = status.pearlStates[cell] ?? null;
  const edges = pearlLoopDirections.flatMap(function describeEdge(direction) {
    const edge = findPearlLoopEdgeToward(board, cell, direction);
    const state = edge === null ? null : (edgeStates[edge] ?? null);
    return state === null
      ? []
      : [`${directionLabels[direction]}に${edgeStateLabels[state]}`];
  });
  return [
    `${row + 1}行${column + 1}列`,
    pearl && pearlLabels[pearl],
    pearlState && pearlStateLabels[pearlState],
    status.branchingCells.includes(cell) ? "枝分かれ" : null,
    ...edges,
  ]
    .filter((part) => part !== null)
    .join(" ");
}

/** 読み上げと、キーボードでマスを移るための、見えないボタン。 */
export function PearlLoopCellReadout({
  board,
  edgeStates,
  status,
  focusedCell,
  onFocusCell,
  onBlurCell,
}: PearlLoopCellReadoutProps) {
  return (
    <div className="sr-only">
      {board.pearls.map((_, cell) => (
        <button
          // biome-ignore lint/suspicious/noArrayIndexKey: マスの番号がボタンの識別になる。
          key={cell}
          type="button"
          data-cell={cell}
          tabIndex={cell === focusedCell ? 0 : -1}
          onFocus={() => onFocusCell(cell)}
          onBlur={onBlurCell}
        >
          {describeCell(board, edgeStates, status, cell)}
        </button>
      ))}
    </div>
  );
}
