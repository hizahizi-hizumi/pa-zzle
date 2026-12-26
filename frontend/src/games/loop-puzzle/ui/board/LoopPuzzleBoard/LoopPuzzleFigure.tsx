import { type Ref, useId } from "react";

import { playPartStyles } from "@/components/play-part-styles";
import type { LoopPuzzleBoard } from "@/games/loop-puzzle/puzzle/board";
import type { LoopPuzzleClueState } from "@/games/loop-puzzle/puzzle/clues";
import type { LoopPuzzleEdgeStates } from "@/games/loop-puzzle/puzzle/edge-state";
import {
  countLoopPuzzleDots,
  getLoopPuzzleEdgeDots,
} from "@/games/loop-puzzle/puzzle/grid";
import type { LoopPuzzleBoardStatus } from "@/games/loop-puzzle/puzzle/rules";
import {
  getBoardFrame,
  getBoardPixelLength,
  getCellCenter,
  getDotPoint,
  getEdgeCenter,
} from "@/games/loop-puzzle/ui/board/board-geometry";
import { LoopEnclosure } from "@/games/loop-puzzle/ui/board/LoopPuzzleBoard/LoopPuzzleFigure/LoopEnclosure";
import { LoopLines } from "@/games/loop-puzzle/ui/board/LoopPuzzleBoard/LoopPuzzleFigure/LoopLines";
import { traceLoop } from "@/games/loop-puzzle/ui/board/loop-geometry";
import { stateMarkTimingClassName } from "@/games/loop-puzzle/ui/board/state-mark-timing";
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
  /** 最後に変えた辺。クリアでは、この辺の線から順に太くなる。 */
  lastChangedEdge: number | null;
  ref?: Ref<SVGSVGElement>;
};

/** 点の間隔を 1 とした寸法。 */
const HIGHLIGHT_WIDTH = 0.34;
/** 強調を点に掛けない長さ。 */
const HIGHLIGHT_INSET = 0.24;
const DOT_RADIUS = 0.05;
const FOCUS_RADIUS = 0.24;
const FOCUS_WIDTH = 0.05;
const CROSS_REACH = 0.1;
const CLUE_FONT_SIZE = 0.54;
const OVER_CLUE_FONT_SIZE = CLUE_FONT_SIZE * 0.88;
const OVER_CLUE_RADIUS = 0.29;
/** 枝分かれの印の寸法。小さい盤でも見つけられるよう、画面の px で決めた分（`_EXTRA_PX`）を足す。 */
const BRANCHING_MARK_RADIUS = 0.136;
const BRANCHING_MARK_RADIUS_EXTRA_PX = 2.08;
const BRANCHING_MARK_OUTLINE_PX = 1.6;
const BRANCHING_CENTER_RADIUS = 0.048;
const BRANCHING_CENTER_RADIUS_EXTRA_PX = 0.45;
/** 数字の高さの中央をマスの中央に合わせるための、文字の大きさに対するずらし。 */
const CLUE_BASELINE_RATIO = 0.355;

/** 太さは待たずに変わるので、数が合っても変えず、色だけで知らせる。 */
const settledClueClassName = cn(playPartStyles.done, "font-semibold");

const clueClassNames = {
  open: cn(playPartStyles.given, "font-semibold"),
  settled: settledClueClassName,
  // 多すぎを知らせる印に隠れる。印は待たずに消えるので、下の数字は読める色のままにしておく。
  over: settledClueClassName,
} as const satisfies Record<LoopPuzzleClueState, string>;

/** 盤と一緒に大きくする。太さは点の間隔を 1 とした長さ。 */
const crossClassName = cn(
  playPartStyles.mark,
  "stroke-[0.035px] [vector-effect:none]",
);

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
  const enclosureClipId = useId();
  const frame = getBoardFrame(board);
  const pixel = getBoardPixelLength(board);
  const branchingDots = new Set(status.branchingDots);
  const lineDots = new Set(
    edgeStates.flatMap((state, edge) =>
      state === "line" ? getLoopPuzzleEdgeDots(board, edge) : [],
    ),
  );
  const loop = solved ? traceLoop(board, edgeStates, lastChangedEdge) : null;

  function renderHighlight(edge: number) {
    const [from, to] = getLoopPuzzleEdgeDots(board, edge);
    const start = getDotPoint(board, from);
    const end = getDotPoint(board, to);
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
        className="stroke-white opacity-65"
      />
    );
  }

  return (
    <svg
      ref={ref}
      aria-hidden="true"
      viewBox={`${frame.x} ${frame.y} ${frame.width} ${frame.height}`}
      // 盤の幅が端数になると、端の点と線が枠の外へ出る。
      className="block size-full overflow-visible"
    >
      {loop !== null && (
        <LoopEnclosure board={board} loop={loop} clipId={enclosureClipId} />
      )}
      {highlightedEdge !== null && renderHighlight(highlightedEdge)}
      {board.clues.map(function renderClue(clue, cell) {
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
              y={y + CLUE_FONT_SIZE * CLUE_BASELINE_RATIO}
              textAnchor="middle"
              fontSize={CLUE_FONT_SIZE}
              data-clue-state={state}
              data-marked={state === "open" || solved ? undefined : ""}
              className={cn(clueClassNames[state], stateMarkTimingClassName)}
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
                className="fill-play-wrong"
              />
              <text
                x={x}
                y={y + OVER_CLUE_FONT_SIZE * CLUE_BASELINE_RATIO}
                textAnchor="middle"
                fontSize={OVER_CLUE_FONT_SIZE}
                className="fill-play-touch font-sans font-bold"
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
              strokeLinecap="round"
              className={crossClassName}
            />
          );
        })}
      {!solved &&
        Array.from({ length: countLoopPuzzleDots(board) }, (_, dot) =>
          lineDots.has(dot) ? null : (
            <circle
              // biome-ignore lint/suspicious/noArrayIndexKey: 点の番号が識別になる。
              key={dot}
              data-unused-dot={dot}
              cx={getDotPoint(board, dot).x}
              cy={getDotPoint(board, dot).y}
              r={DOT_RADIUS}
              className="fill-play-rule-strong"
            />
          ),
        )}
      <LoopLines board={board} edgeStates={edgeStates} loop={loop} />
      {Array.from(
        { length: countLoopPuzzleDots(board) },
        function renderBranchingMark(_, dot) {
          const { x, y } = getDotPoint(board, dot);
          const branching = branchingDots.has(dot);
          return (
            <g
              // biome-ignore lint/suspicious/noArrayIndexKey: 点の番号が識別になる。
              key={dot}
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
                r={
                  BRANCHING_MARK_RADIUS + BRANCHING_MARK_RADIUS_EXTRA_PX * pixel
                }
                strokeWidth={BRANCHING_MARK_OUTLINE_PX * pixel}
                className="fill-play-wrong stroke-play-touch"
              />
              <circle
                cx={x}
                cy={y}
                r={
                  BRANCHING_CENTER_RADIUS +
                  BRANCHING_CENTER_RADIUS_EXTRA_PX * pixel
                }
                className="fill-play-touch"
              />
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
          className="fill-none stroke-play-given"
        />
      )}
    </svg>
  );
}
