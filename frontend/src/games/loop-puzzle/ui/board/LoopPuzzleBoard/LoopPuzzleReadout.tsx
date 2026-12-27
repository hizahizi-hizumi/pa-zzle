import type { LoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";
import type {
  LoopPuzzleEdgeState,
  LoopPuzzleEdgeStates,
} from "@/games/loop-puzzle/puzzle/edge-state";
import {
  countLoopPuzzleDots,
  findLoopPuzzleEdgeBetween,
  getLoopPuzzleDotPosition,
  getLoopPuzzleNeighborDot,
  type LoopPuzzleDirection,
} from "@/games/loop-puzzle/puzzle/grid";

type LoopPuzzleReadoutProps = {
  board: LoopPuzzleBoard;
  edgeStates: LoopPuzzleEdgeStates;
  focusedDot: number;
  onFocusDot: (dot: number) => void;
  onBlurDot: () => void;
};

const directionLabels = {
  up: "上",
  right: "右",
  down: "下",
  left: "左",
} as const satisfies Record<LoopPuzzleDirection, string>;

const directions = Object.keys(directionLabels) as LoopPuzzleDirection[];

const edgeStateLabels = {
  line: "線",
  cross: "×",
} as const satisfies Record<Exclude<LoopPuzzleEdgeState, null>, string>;

function describeDot(
  board: LoopPuzzleBoard,
  edgeStates: LoopPuzzleEdgeStates,
  dot: number,
): string {
  const { row, column } = getLoopPuzzleDotPosition(board, dot);
  const marks = directions.flatMap(function describeEdge(direction) {
    const neighbor = getLoopPuzzleNeighborDot(board, dot, direction);
    const edge =
      neighbor === null
        ? null
        : findLoopPuzzleEdgeBetween(board, dot, neighbor);
    const state = edge === null ? null : (edgeStates[edge] ?? null);
    return state === null
      ? []
      : [`${directionLabels[direction]}に${edgeStateLabels[state]}`];
  });
  return [`${row + 1}行${column + 1}列の点`, ...marks].join(" ");
}

/** 読み上げと、キーボードで点を移るための、見えない盤面。 */
export function LoopPuzzleReadout({
  board,
  edgeStates,
  focusedDot,
  onFocusDot,
  onBlurDot,
}: LoopPuzzleReadoutProps) {
  return (
    <div className="sr-only">
      <ul aria-label="数字">
        {board.clues.map((clue, cell) =>
          clue === null ? null : (
            // biome-ignore lint/suspicious/noArrayIndexKey: マスの番号が数字の識別になる。
            <li key={cell}>
              {`${Math.floor(cell / board.columns) + 1}行${(cell % board.columns) + 1}列のマス 数字${clue}`}
            </li>
          ),
        )}
      </ul>
      <ul aria-label="点">
        {Array.from({ length: countLoopPuzzleDots(board) }, (_, dot) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: 点の番号がボタンの識別になる。
          <li key={dot}>
            <button
              type="button"
              data-dot={dot}
              tabIndex={dot === focusedDot ? 0 : -1}
              onFocus={() => onFocusDot(dot)}
              onBlur={onBlurDot}
            >
              {describeDot(board, edgeStates, dot)}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
