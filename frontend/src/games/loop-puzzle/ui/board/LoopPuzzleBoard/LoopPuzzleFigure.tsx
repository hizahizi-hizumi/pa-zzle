import { type Ref, useId } from "react";

import type { LoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";
import type { LoopPuzzleClueState } from "@/games/loop-puzzle/puzzle/clues";
import type { LoopPuzzleEdgeStates } from "@/games/loop-puzzle/puzzle/edge-state";
import { countLoopPuzzleDots } from "@/games/loop-puzzle/puzzle/grid";
import type { LoopPuzzleBoardStatus } from "@/games/loop-puzzle/puzzle/rules";
import {
  BOARD_MARGIN,
  getCellCenter,
  getDotPoint,
  getEdgeCenter,
} from "@/games/loop-puzzle/ui/board/board-geometry";
import {
  LIGHT_LENGTH,
  LIT_STRING_LENGTH,
  loopClearParts,
} from "@/games/loop-puzzle/ui/board/play-loop-clear";
import { stateMarkTimingClassName } from "@/games/loop-puzzle/ui/board/state-mark-timing";
import {
  createLoopPath,
  createStringPath,
  getEdgeSegment,
} from "@/games/loop-puzzle/ui/board/string-geometry";
import { cn } from "@/lib/utils";

type LoopPuzzleFigureProps = {
  board: LoopPuzzleBoard;
  edgeStates: LoopPuzzleEdgeStates;
  status: LoopPuzzleBoardStatus;
  solved: boolean;
  /** 押すと変わる辺。 */
  highlightedEdge: number | null;
  /** キーボードの今の点。 */
  focusedDot: number | null;
  /** 最後に変えた辺。クリアの光は、この辺から輪を1周する。 */
  lastChangedEdge: number | null;
  ref?: Ref<SVGSVGElement>;
};

/** 点の間隔を 1 とした寸法。 */
const STRING_WIDTH = 0.12;
const TWIST_WIDTH = 0.035;
const TWIST_LENGTH = 0.05;
const LIGHT_WIDTH = 0.2;
const HIGHLIGHT_WIDTH = 0.3;
/** 強調を点のピンに掛けない長さ。 */
const HIGHLIGHT_INSET = 0.24;
const PIN_RADIUS = 0.07;
const PIN_SHINE_RADIUS = 0.024;
const PIN_SHINE_OFFSET = 0.022;
const FOCUS_RADIUS = 0.24;
const FOCUS_WIDTH = 0.05;
const BRANCHING_RADIUS = 0.17;
const BRANCHING_RIM_WIDTH = 0.06;
const BRANCHING_CORE_RADIUS = 0.06;
const CROSS_REACH = 0.1;
const CROSS_WIDTH = 0.05;
const CLUE_FONT_SIZE = 0.52;
const OVER_CLUE_RADIUS = 0.32;
/** 数字の高さの中央を、マスの中央に合わせるためのずらし。 */
const CLUE_BASELINE_OFFSET = 0.187;

const clueClassNames = {
  open: "fill-(--pin-board-clue)",
  settled: "fill-(--pin-board-clue-settled)",
  // 多すぎを知らせる印に隠れる。印は待たずに消えるので、下の数字は読める色のままにしておく。
  over: "fill-(--pin-board-clue-settled)",
} as const satisfies Record<LoopPuzzleClueState, string>;

export function LoopPuzzleFigure({
  board,
  edgeStates,
  status,
  solved,
  highlightedEdge,
  focusedDot,
  lastChangedEdge,
  ref,
}: LoopPuzzleFigureProps) {
  const loopClipId = useId();
  const { columns, rows, clues } = board;
  const branchingDots = new Set(status.branchingDots);
  const stringPath = createStringPath(board, edgeStates);
  const loopPath = solved
    ? createLoopPath(board, edgeStates, lastChangedEdge)
    : null;

  function renderHighlight(edge: number) {
    const { start, end } = getEdgeSegment(board, edgeStates, edge);
    const alongX = (end.x - start.x) * HIGHLIGHT_INSET;
    const alongY = (end.y - start.y) * HIGHLIGHT_INSET;
    return (
      <line
        data-highlighted-edge={edge}
        x1={start.x + alongX}
        y1={start.y + alongY}
        x2={end.x - alongX}
        y2={end.y - alongY}
        strokeWidth={HIGHLIGHT_WIDTH}
        strokeLinecap="round"
        className="stroke-(--pin-board-highlight) opacity-25"
      />
    );
  }

  return (
    <svg
      ref={ref}
      aria-hidden="true"
      viewBox={`${-BOARD_MARGIN} ${-BOARD_MARGIN} ${columns + BOARD_MARGIN * 2} ${rows + BOARD_MARGIN * 2}`}
      // 盤の幅が端数になると、角丸の端が枠の外へ出る。
      className="block size-full overflow-visible"
    >
      <rect
        x={-BOARD_MARGIN}
        y={-BOARD_MARGIN}
        width={columns + BOARD_MARGIN * 2}
        height={rows + BOARD_MARGIN * 2}
        rx={0.12}
        className="fill-(--pin-board-board)"
      />
      {loopPath !== null && (
        <>
          <clipPath id={loopClipId}>
            <path d={loopPath} />
          </clipPath>
          <g clipPath={`url(#${loopClipId})`}>
            <circle
              {...{ [loopClearParts.cloth]: "" }}
              cx={columns / 2}
              cy={rows / 2}
              r={Math.hypot(columns, rows) / 2 + BOARD_MARGIN}
              className="origin-center fill-(--pin-board-cloth) [transform-box:fill-box]"
            />
          </g>
        </>
      )}
      {highlightedEdge !== null && renderHighlight(highlightedEdge)}
      {clues.map(function renderClue(clue, cell) {
        const inspectedState = status.clueStates[cell] ?? null;
        if (clue === null || inspectedState === null) {
          return null;
        }
        // まわりに × を付けずに解いた 0 だけが、まだ終わっていないように見えないようにする。
        const state = solved ? "settled" : inspectedState;
        const { x, y } = getCellCenter(board, cell);
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: マスの番号が数字の識別になる。
          <g key={cell}>
            <text
              x={x}
              y={y + CLUE_BASELINE_OFFSET}
              textAnchor="middle"
              fontSize={CLUE_FONT_SIZE}
              data-clue-state={state}
              data-marked={state === "open" || solved ? undefined : ""}
              className={cn(
                "font-sans font-semibold",
                stateMarkTimingClassName,
                clueClassNames[state],
              )}
            >
              {clue}
            </text>
            <g
              data-marked={state === "over" ? "" : undefined}
              className={cn(
                stateMarkTimingClassName,
                state === "over" ? "opacity-100" : "opacity-0",
              )}
            >
              <circle
                cx={x}
                cy={y}
                r={OVER_CLUE_RADIUS}
                className="fill-(--pin-board-violation)"
              />
              <text
                x={x}
                y={y + CLUE_BASELINE_OFFSET}
                textAnchor="middle"
                fontSize={CLUE_FONT_SIZE}
                className="fill-(--pin-board-board) font-sans font-semibold"
              >
                {clue}
              </text>
            </g>
          </g>
        );
      })}
      {!solved &&
        edgeStates.map(function renderCross(state, edge) {
          if (state !== "cross") {
            return null;
          }
          const { x, y } = getEdgeCenter(board, edge);
          return (
            <path
              // biome-ignore lint/suspicious/noArrayIndexKey: 辺の番号が × の識別になる。
              key={edge}
              data-cross={edge}
              d={`M${x - CROSS_REACH} ${y - CROSS_REACH}l${CROSS_REACH * 2} ${CROSS_REACH * 2}m0 ${-CROSS_REACH * 2}l${-CROSS_REACH * 2} ${CROSS_REACH * 2}`}
              strokeWidth={CROSS_WIDTH}
              strokeLinecap="round"
              className="fill-none stroke-(--pin-board-chalk)"
            />
          );
        })}
      <path
        d={stringPath}
        strokeWidth={STRING_WIDTH}
        strokeLinecap="round"
        className="fill-none stroke-(--pin-board-string)"
      />
      <path
        d={stringPath}
        strokeWidth={TWIST_WIDTH}
        strokeDasharray={TWIST_LENGTH}
        className="fill-none stroke-(--pin-board-string-twist)"
      />
      {loopPath !== null && (
        <>
          <path
            {...{ [loopClearParts.litString]: "" }}
            d={loopPath}
            pathLength={1}
            strokeWidth={STRING_WIDTH}
            strokeDasharray={`${LIT_STRING_LENGTH} 2`}
            strokeLinejoin="round"
            className="fill-none stroke-(--pin-board-string-lit)"
          />
          <path
            {...{ [loopClearParts.light]: "" }}
            d={loopPath}
            pathLength={1}
            strokeWidth={LIGHT_WIDTH}
            strokeDasharray={`${LIGHT_LENGTH} 2`}
            className="fill-none stroke-(--pin-board-highlight) opacity-0"
          />
        </>
      )}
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
                cx={x - PIN_SHINE_OFFSET}
                cy={y - PIN_SHINE_OFFSET}
                r={PIN_SHINE_RADIUS}
                className="fill-(--pin-board-pin-shine)"
              />
              <g
                data-branching={branching ? dot : undefined}
                data-marked={branching ? "" : undefined}
                className={cn(
                  stateMarkTimingClassName,
                  branching ? "opacity-100" : "opacity-0",
                )}
              >
                <circle
                  cx={x}
                  cy={y}
                  r={BRANCHING_RADIUS}
                  strokeWidth={BRANCHING_RIM_WIDTH}
                  className="fill-(--pin-board-violation) stroke-(--pin-board-board)"
                />
                <circle
                  cx={x}
                  cy={y}
                  r={BRANCHING_CORE_RADIUS}
                  className="fill-(--pin-board-board)"
                />
              </g>
            </g>
          );
        },
      )}
      {focusedDot !== null && (
        <circle
          data-focused-dot={focusedDot}
          cx={getDotPoint(board, focusedDot).x}
          cy={getDotPoint(board, focusedDot).y}
          r={FOCUS_RADIUS}
          strokeWidth={FOCUS_WIDTH}
          className="fill-none stroke-(--pin-board-highlight)"
        />
      )}
    </svg>
  );
}
