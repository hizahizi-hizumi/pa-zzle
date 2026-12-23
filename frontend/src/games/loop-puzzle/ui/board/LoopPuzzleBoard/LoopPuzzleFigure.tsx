import type { Ref } from "react";

import type { LoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";
import type { LoopPuzzleClueState } from "@/games/loop-puzzle/puzzle/clues";
import type { LoopPuzzleEdgeStates } from "@/games/loop-puzzle/puzzle/edge-state";
import {
  countLoopPuzzleDots,
  getLoopPuzzleEdgeDots,
} from "@/games/loop-puzzle/puzzle/grid";
import { listLoopPuzzleEnclosedCells } from "@/games/loop-puzzle/puzzle/loop";
import type { LoopPuzzleBoardStatus } from "@/games/loop-puzzle/puzzle/rules";
import {
  BOARD_MARGIN,
  getCellCenter,
  getDotPoint,
  getEdgeCenter,
} from "@/games/loop-puzzle/ui/board/board-geometry";
import { stateMarkTimingClassName } from "@/games/loop-puzzle/ui/board/state-mark-timing";
import { cn } from "@/lib/utils";

type LoopPuzzleFigureProps = {
  board: LoopPuzzleBoard;
  edgeStates: LoopPuzzleEdgeStates;
  status: LoopPuzzleBoardStatus;
  solved: boolean;
  ref?: Ref<SVGSVGElement>;
};

/** 点の間隔を 1 とした寸法。 */
const STRING_WIDTH = 0.15;
const PIN_RADIUS = 0.075;
const BRANCHING_PIN_RADIUS = 0.16;
const CROSS_REACH = 0.1;
const CROSS_WIDTH = 0.045;
const CLUE_FONT_SIZE = 0.5;
/** 数字の高さの中央を、マスの中央に合わせるためのずらし。 */
const CLUE_BASELINE_OFFSET = 0.18;

const clueClassNames = {
  open: "fill-(--pin-board-clue)",
  settled: "fill-(--pin-board-clue) opacity-35",
  over: "fill-(--pin-board-violation)",
} as const satisfies Record<LoopPuzzleClueState, string>;

export function LoopPuzzleFigure({
  board,
  edgeStates,
  status,
  solved,
  ref,
}: LoopPuzzleFigureProps) {
  const { columns, rows, clues } = board;
  const branchingDots = new Set(status.branchingDots);

  function listEdgesIn(target: "line" | "cross"): number[] {
    return edgeStates.flatMap((state, edge) =>
      state === target ? [edge] : [],
    );
  }

  return (
    <svg
      ref={ref}
      aria-hidden="true"
      viewBox={`${-BOARD_MARGIN} ${-BOARD_MARGIN} ${columns + BOARD_MARGIN * 2} ${rows + BOARD_MARGIN * 2}`}
      className="block size-full"
    >
      <rect
        x={-BOARD_MARGIN}
        y={-BOARD_MARGIN}
        width={columns + BOARD_MARGIN * 2}
        height={rows + BOARD_MARGIN * 2}
        rx={0.12}
        className="fill-(--pin-board-board)"
      />
      {solved && (
        <g data-cloth className="fill-(--pin-board-cloth)">
          {listLoopPuzzleEnclosedCells(board, edgeStates).map((cell) => (
            <rect
              key={cell}
              x={cell % columns}
              y={Math.floor(cell / columns)}
              width={1}
              height={1}
              // 隣り合う布の間に、描画の丸めで板の色の筋を出さない。
              strokeWidth={0.02}
              className="stroke-(--pin-board-cloth)"
            />
          ))}
        </g>
      )}
      {clues.map(function renderClue(clue, cell) {
        const inspectedState = status.clueStates[cell] ?? null;
        if (clue === null || inspectedState === null) {
          return null;
        }
        // まわりに × を付けずに解いた 0 だけが、まだ終わっていないように見えないようにする。
        const state = solved ? "settled" : inspectedState;
        const { x, y } = getCellCenter(board, cell);
        return (
          <text
            // biome-ignore lint/suspicious/noArrayIndexKey: マスの番号が数字の識別になる。
            key={cell}
            x={x}
            y={y + CLUE_BASELINE_OFFSET}
            textAnchor="middle"
            fontSize={CLUE_FONT_SIZE}
            data-clue-state={state}
            data-marked={state === "open" ? undefined : ""}
            className={cn(
              "font-sans font-semibold",
              stateMarkTimingClassName,
              clueClassNames[state],
            )}
          >
            {clue}
          </text>
        );
      })}
      {!solved &&
        listEdgesIn("cross").map(function renderCross(edge) {
          const { x, y } = getEdgeCenter(board, edge);
          return (
            <path
              key={edge}
              data-cross={edge}
              d={`M${x - CROSS_REACH} ${y - CROSS_REACH}l${CROSS_REACH * 2} ${CROSS_REACH * 2}m0 ${-CROSS_REACH * 2}l${-CROSS_REACH * 2} ${CROSS_REACH * 2}`}
              strokeWidth={CROSS_WIDTH}
              strokeLinecap="round"
              className="fill-none stroke-(--pin-board-chalk)"
            />
          );
        })}
      {listEdgesIn("line").map(function renderString(edge) {
        const [from, to] = getLoopPuzzleEdgeDots(board, edge);
        const start = getDotPoint(board, from);
        const end = getDotPoint(board, to);
        return (
          <line
            key={edge}
            data-string={edge}
            x1={start.x}
            y1={start.y}
            x2={end.x}
            y2={end.y}
            strokeWidth={STRING_WIDTH}
            strokeLinecap="round"
            className="stroke-(--pin-board-string)"
          />
        );
      })}
      {Array.from(
        { length: countLoopPuzzleDots(board) },
        function renderPin(_, dot) {
          const { x, y } = getDotPoint(board, dot);
          const branching = branchingDots.has(dot);
          return (
            // biome-ignore lint/suspicious/noArrayIndexKey: 点の番号がピンの識別になる。
            <g key={dot}>
              <circle
                cx={x}
                cy={y}
                r={PIN_RADIUS}
                className="fill-(--pin-board-pin)"
              />
              <circle
                cx={x}
                cy={y}
                r={BRANCHING_PIN_RADIUS}
                data-branching={branching ? dot : undefined}
                data-marked={branching ? "" : undefined}
                className={cn(
                  "fill-(--pin-board-violation)",
                  stateMarkTimingClassName,
                  branching ? "opacity-100" : "opacity-0",
                )}
              />
            </g>
          );
        },
      )}
    </svg>
  );
}
