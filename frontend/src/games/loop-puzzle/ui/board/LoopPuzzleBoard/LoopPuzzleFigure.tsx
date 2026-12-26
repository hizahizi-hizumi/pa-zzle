import { type Ref, useEffect, useId, useRef } from "react";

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
import {
  createFenceBoards,
  type FencePiece,
  fenceLayers,
  getFenceSize,
  listFencePieces,
  traceFenceLoop,
} from "@/games/loop-puzzle/ui/board/fence-geometry";
import { FencePostFigure } from "@/games/loop-puzzle/ui/board/LoopPuzzleBoard/LoopPuzzleFigure/FencePostFigure";
import { FenceSectionFigure } from "@/games/loop-puzzle/ui/board/LoopPuzzleBoard/LoopPuzzleFigure/FenceSectionFigure";
import { Flock } from "@/games/loop-puzzle/ui/board/LoopPuzzleBoard/LoopPuzzleFigure/Flock";
import { LushGrass } from "@/games/loop-puzzle/ui/board/LoopPuzzleBoard/LoopPuzzleFigure/LushGrass";
import { PastureField } from "@/games/loop-puzzle/ui/board/LoopPuzzleBoard/LoopPuzzleFigure/PastureField";
import { stateMarkTimingClassName } from "@/games/loop-puzzle/ui/board/state-mark-timing";
import { cn } from "@/lib/utils";

type LoopPuzzleFigureProps = {
  board: LoopPuzzleBoard;
  edgeStates: LoopPuzzleEdgeStates;
  status: LoopPuzzleBoardStatus;
  solved: boolean;
  /** 押すと変わる辺。 */
  highlightedEdge: number | null;
  /** キーボードの今の杭。 */
  focusedDot: number | null;
  /** 最後に変えた辺。クリアでは、この辺の柵から順に跳ねる。 */
  lastChangedEdge: number | null;
  ref?: Ref<SVGSVGElement>;
};

/** 杭の間隔を 1 とした寸法。 */
const HIGHLIGHT_WIDTH = 0.34;
/** 強調を杭に掛けない長さ。 */
const HIGHLIGHT_INSET = 0.24;
const FOCUS_RADIUS = 0.24;
const FOCUS_WIDTH = 0.05;
const CROSS_REACH = 0.1;
const CLUE_FONT_SIZE = 0.54;
const OVER_CLUE_FONT_SIZE = CLUE_FONT_SIZE * 0.88;
const OVER_CLUE_RADIUS = 0.29;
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

/** 白い盤ではなく草の上に付けるので、共通の印より太くし、盤と一緒に大きくする。太さは杭の間隔を 1 とした長さ。 */
const crossClassName = cn(
  playPartStyles.mark,
  "stroke-[0.045px] [vector-effect:none]",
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
  const boardOpenedRef = useRef(false);
  const frame = getBoardFrame(board);
  const pixel = getBoardPixelLength(board);
  const fenceSize = getFenceSize(board);
  const fenceBoards = createFenceBoards(fenceSize);
  const branchingDots = new Set(status.branchingDots);
  const fencePieces = listFencePieces(board, edgeStates);
  const fenceLoop = solved
    ? traceFenceLoop(board, edgeStates, lastChangedEdge)
    : null;

  useEffect(() => {
    boardOpenedRef.current = true;
    return () => {
      boardOpenedRef.current = false;
    };
  }, []);

  function getLoopOrder(piece: FencePiece): number | undefined {
    const order =
      (piece.kind === "section"
        ? fenceLoop?.edges.indexOf(piece.edge)
        : fenceLoop?.dots.indexOf(piece.dot)) ?? -1;
    if (order === -1) {
      return undefined;
    }
    return piece.kind === "section" ? order : order + 0.5;
  }

  const highlightsFence =
    highlightedEdge !== null && edgeStates[highlightedEdge] === "line";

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
        // 白い柵の上では白が見えないので、柵は暗くして示す。
        className={
          highlightsFence
            ? "stroke-play-line opacity-25"
            : "stroke-(--pasture-highlight) opacity-65"
        }
      />
    );
  }

  const highlight =
    highlightedEdge === null ? null : renderHighlight(highlightedEdge);

  return (
    <svg
      ref={ref}
      aria-hidden="true"
      viewBox={`${frame.x} ${frame.y} ${frame.width} ${frame.height}`}
      // 盤の幅が端数になると、角丸の端が枠の外へ出る。
      className="block size-full overflow-visible"
    >
      <PastureField board={board} />
      {fenceLoop !== null && (
        <LushGrass board={board} loop={fenceLoop} clipId={enclosureClipId} />
      )}
      {!highlightsFence && highlight}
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
                className="fill-play-touch font-sans font-semibold"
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
      {fencePieces.map(function renderBarePost(piece) {
        if (piece.kind === "section" || piece.fenced) {
          return null;
        }
        return (
          <circle
            key={piece.dot}
            cx={piece.point.x}
            cy={piece.point.y}
            r={0.045 + 1.2 * pixel}
            className="fill-(--pasture-post)"
          />
        );
      })}
      {fenceLayers.map((layer) => (
        <g key={layer} strokeWidth={fenceSize.seamWidth} strokeLinejoin="round">
          {fencePieces.map(function renderFencePiece(piece) {
            if (piece.kind === "section") {
              return (
                <FenceSectionFigure
                  key={`section-${piece.edge}`}
                  section={piece}
                  boards={fenceBoards[piece.direction]}
                  layer={layer}
                  boardOpenedRef={boardOpenedRef}
                  loopOrder={getLoopOrder(piece)}
                />
              );
            }
            return piece.fenced && layer !== "seam" ? (
              <FencePostFigure
                key={`post-${piece.dot}`}
                point={piece.point}
                size={fenceSize}
                layer={layer}
                boardOpenedRef={boardOpenedRef}
                loopOrder={getLoopOrder(piece)}
              />
            ) : null;
          })}
        </g>
      ))}
      {highlightsFence && highlight}
      {fenceLoop !== null && (
        <Flock
          board={board}
          edgeStates={edgeStates}
          closedEdge={fenceLoop.edges[0] ?? 0}
        />
      )}
      {Array.from(
        { length: countLoopPuzzleDots(board) },
        function renderBranchingMark(_, dot) {
          const { x, y } = getDotPoint(board, dot);
          const branching = branchingDots.has(dot);
          return (
            <g
              // biome-ignore lint/suspicious/noArrayIndexKey: 点の番号が杭の識別になる。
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
                r={fenceSize.width * 0.8 + 0.8 * pixel}
                strokeWidth={1.6 * pixel}
                className="fill-play-wrong stroke-play-touch"
              />
              <circle
                cx={x}
                cy={y}
                r={fenceSize.width * 0.28}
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
          className="fill-none stroke-(--pasture-focus)"
        />
      )}
    </svg>
  );
}
