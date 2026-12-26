import { type Ref, useId } from "react";

import { PlayRecessFilter } from "@/components/PlayRecessFilter";
import { playPartStyles } from "@/components/play-part-styles";
import {
  getHitofudePuzzleCellPosition,
  type HitofudePuzzleBoard,
} from "@/games/hitofude-puzzle/puzzle/board";
import {
  getCellSquaresPath,
  getGridPath,
  getHolePath,
  getOutlinePath,
} from "@/games/hitofude-puzzle/ui/board/board-shapes";
import {
  getRouteLinePath,
  ROUTE_PATH_UNIT,
  type RoutePoint,
} from "@/games/hitofude-puzzle/ui/board/route-line";

type HitofudePuzzleFigureProps = {
  board: HitofudePuzzleBoard;

  path: readonly number[];
  isDeadEnd: boolean;
  solved: boolean;

  headHeld?: boolean;
  blockedCell?: number | null;
  /** 覆いで色の差が縮んでも、穴と通れるマスを見分けられるようにする。 */
  outlined?: boolean;
  // 非表示にする右の列はすべて穴であることが前提。
  visibleColumns?: number;
  ref?: Ref<SVGSVGElement>;
};

/** 影の長さを決めたときの、盤面の一辺の px。盤面の大きさが変わっても、マスに対する影の比を保つ。 */
const REFERENCE_BOARD_SIDE_PX = 345;
const LINE_WIDTH = 0.42;
const START_MARK_RADIUS = 0.075;
const HEAD_RADIUS = 0.29;
const HEAD_OUTLINE_WIDTH = 0.07;
const HELD_HEAD_PX = { lift: 2, shadowOffset: 6, shadowBlur: 5 } as const;
// 指を置いたままでも、行き止まりになったことに気づけるようにする。
const DEAD_END_HEAD_RADIUS = 0.4;
const DEAD_END_HEAD_OUTLINE_WIDTH = 0.05;
const DEAD_END_BAR_HALF_LENGTH = 0.18;
const DEAD_END_BAR_WIDTH = 0.14;
// 下の道の色を残して光として読めるようにする。
const CLEAR_TRACE_WIDTH = 0.1;
const END_MARK_RADIUS = 0.19;
const END_MARK_OUTLINE_WIDTH = 0.08;
// 短い表示でも見落とさず、道と重なっても識別できるようにする。
const BLOCKED_MARK_REACH = 0.26;
const BLOCKED_MARK_WIDTH = 0.13;
const BLOCKED_MARK_OUTLINE_WIDTH = 0.25;
const BLOCKED_MARK_PATH = `M${-BLOCKED_MARK_REACH} ${-BLOCKED_MARK_REACH}L${BLOCKED_MARK_REACH} ${BLOCKED_MARK_REACH}M${-BLOCKED_MARK_REACH} ${BLOCKED_MARK_REACH}L${BLOCKED_MARK_REACH} ${-BLOCKED_MARK_REACH}`;

/** 残りのマスをひと目で見つけられるよう、通ったマスの面を背景より濃くする。 */
export const hitofudePuzzleVisitedClassName = "fill-play-own/22";

function getCellCenter(size: number, cell: number): RoutePoint {
  const { row, column } = getHitofudePuzzleCellPosition(size, cell);
  return { x: column + 0.5, y: row + 0.5 };
}

export const hitofudePuzzleFigureParts = {
  stroke: "data-stroke",
  visitedCells: "data-visited-cells",
  head: "data-head",
  clearTrace: "data-clear-trace",
  endMark: "data-end-mark",
  blockedMark: "data-blocked-mark",
} as const;

export function HitofudePuzzleFigure({
  board,
  path,
  isDeadEnd,
  solved,
  headHeld = false,
  blockedCell = null,
  outlined = false,
  visibleColumns = board.size,
  ref,
}: HitofudePuzzleFigureProps) {
  const { size } = board;
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const holeFilterId = `hitofude-hole-${id}`;
  const boardClipId = `hitofude-board-${id}`;
  const heldHeadFilterId = `hitofude-held-head-${id}`;
  const unitsPerPixel = size / REFERENCE_BOARD_SIDE_PX;
  const start = getCellCenter(size, board.start);
  const head = getCellCenter(size, path.at(-1) ?? board.start);
  const routeLinePath = getRouteLinePath(
    path.map((cell) => getCellCenter(size, cell)),
  );
  const blockedMarkCenter =
    blockedCell === null ? null : getCellCenter(size, blockedCell);

  return (
    <svg
      ref={ref}
      viewBox={`0 0 ${size} ${size}`}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full overflow-visible"
    >
      <PlayRecessFilter
        id={holeFilterId}
        depth="deep"
        unitsPerPixel={unitsPerPixel}
      />
      <clipPath id={boardClipId}>
        <rect width={size} height={size} />
      </clipPath>
      {/* 盤面の端の穴で、へこみの縁の光が地の上へはみ出さないようにする。 */}
      <g clipPath={`url(#${boardClipId})`}>
        <path
          d={getHolePath(board, visibleColumns)}
          filter={`url(#${holeFilterId})`}
          className="fill-play-recess"
        />
      </g>
      <path
        {...{ [hitofudePuzzleFigureParts.visitedCells]: "" }}
        d={getCellSquaresPath(size, path)}
        className={hitofudePuzzleVisitedClassName}
      />
      <path d={getGridPath(board)} className={playPartStyles.rule} />
      <rect
        width={visibleColumns}
        height={size}
        className={playPartStyles.rule}
      />
      {outlined && (
        <path
          d={getOutlinePath(board)}
          strokeLinecap="square"
          className={playPartStyles.barrier}
        />
      )}
      <g transform={`scale(${1 / ROUTE_PATH_UNIT})`}>
        <path
          {...{ [hitofudePuzzleFigureParts.stroke]: path.length }}
          d={routeLinePath}
          strokeWidth={LINE_WIDTH * ROUTE_PATH_UNIT}
          strokeLinecap="round"
          className="fill-none stroke-play-own"
        />
        {solved ? (
          <path
            {...{ [hitofudePuzzleFigureParts.clearTrace]: "" }}
            d={routeLinePath}
            pathLength={1}
            strokeWidth={CLEAR_TRACE_WIDTH * ROUTE_PATH_UNIT}
            className="fill-none stroke-play-touch/80"
          />
        ) : null}
      </g>
      <circle
        cx={start.x}
        cy={start.y}
        r={START_MARK_RADIUS}
        className="fill-play-touch"
      />
      <g transform={`translate(${head.x} ${head.y})`}>
        {solved ? (
          <circle
            {...{ [hitofudePuzzleFigureParts.endMark]: "" }}
            r={END_MARK_RADIUS}
            strokeWidth={END_MARK_OUTLINE_WIDTH}
            className="fill-play-own stroke-play-touch"
          />
        ) : (
          // 揺れは CSS の transform で動かすので、位置の transform 属性とは別の要素に置く。
          <g
            {...{
              [hitofudePuzzleFigureParts.head]: headHeld ? "held" : "resting",
            }}
          >
            {headHeld && (
              <filter
                id={heldHeadFilterId}
                x="-100%"
                y="-100%"
                width="300%"
                height="300%"
              >
                <feDropShadow
                  dx={0}
                  dy={HELD_HEAD_PX.shadowOffset * unitsPerPixel}
                  stdDeviation={HELD_HEAD_PX.shadowBlur * unitsPerPixel}
                  floodOpacity={0.35}
                  className="[flood-color:var(--play-own-color)]"
                />
              </filter>
            )}
            <g
              transform={
                headHeld
                  ? `translate(0 ${-HELD_HEAD_PX.lift * unitsPerPixel})`
                  : undefined
              }
            >
              <circle
                r={isDeadEnd ? DEAD_END_HEAD_RADIUS : HEAD_RADIUS}
                strokeWidth={
                  isDeadEnd ? DEAD_END_HEAD_OUTLINE_WIDTH : HEAD_OUTLINE_WIDTH
                }
                filter={headHeld ? `url(#${heldHeadFilterId})` : undefined}
                className={
                  isDeadEnd
                    ? "fill-play-given stroke-play-touch"
                    : "fill-play-touch stroke-play-own"
                }
              />
              {isDeadEnd && (
                <path
                  d={`M${-DEAD_END_BAR_HALF_LENGTH} 0H${DEAD_END_BAR_HALF_LENGTH}`}
                  strokeWidth={DEAD_END_BAR_WIDTH}
                  strokeLinecap="round"
                  className="stroke-play-touch"
                />
              )}
            </g>
          </g>
        )}
      </g>
      {blockedMarkCenter === null ? null : (
        <g
          {...{ [hitofudePuzzleFigureParts.blockedMark]: "" }}
          transform={`translate(${blockedMarkCenter.x} ${blockedMarkCenter.y})`}
          opacity={0}
          strokeLinecap="round"
        >
          <path
            d={BLOCKED_MARK_PATH}
            strokeWidth={BLOCKED_MARK_OUTLINE_WIDTH}
            className="stroke-play-touch"
          />
          <path
            d={BLOCKED_MARK_PATH}
            strokeWidth={BLOCKED_MARK_WIDTH}
            className="stroke-play-wrong"
          />
        </g>
      )}
    </svg>
  );
}
