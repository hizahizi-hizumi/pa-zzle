import type { Ref } from "react";

import {
  getHitofudePuzzleCellPosition,
  type HitofudePuzzleBoard,
  listHitofudePuzzleOpenCells,
} from "@/games/hitofude-puzzle/puzzle/board";
import {
  formatHitofudePuzzleOutlinePath,
  listHitofudePuzzleOutlineEdges,
} from "@/games/hitofude-puzzle/ui/board/board-outline";
import {
  getPathColor,
  getVisitedCellColor,
  hitofudePuzzleToneClassNames,
} from "@/games/hitofude-puzzle/ui/hitofude-puzzle-tone";
import { cn } from "@/lib/utils";

type HitofudePuzzleFigureProps = {
  board: HitofudePuzzleBoard;

  path: readonly number[];
  isDeadEnd: boolean;
  solved: boolean;

  blockedCell?: number | null;
  ref?: Ref<SVGSVGElement>;
};


const PATH_LINE_WIDTH = 0.3;
const START_MARK_RADIUS = 0.2;
const START_MARK_OUTLINE_WIDTH = 0.07;
/** 先端は指に隠れるので、マス幅に対して大きめの輪にする。道が始点だけのときも、輪の内に始点の印が見える。 */
const HEAD_RING_RADIUS = 0.37;
const HEAD_RING_WIDTH = 0.09;




const DEAD_END_HEAD_RADIUS = HEAD_RING_RADIUS + HEAD_RING_WIDTH / 2;
const DEAD_END_BAR_HALF_LENGTH = 0.24;
const DEAD_END_BAR_WIDTH = 0.12;
/** クリアしたとき道をなぞる光の太さ。道の線の半分ほどにし、道の色の上で光として読める太さにする。 */
const CLEAR_TRACE_WIDTH = 0.15;
/** クリアしたとき、先端の輪に代えて終点に置く印の半径。始点の印より一回り大きくし、道の両端を結ぶ。 */
const END_MARK_RADIUS = 0.26;
/**
 * 阻まれたマスの×の、中心から端までの長さと太さ。マスの半分ほどに広げ、短く点いても見落とされない大きさにする。
 * 下に敷くマスの地の色の縁で、道の上でも読めるようにする。
 */
const BLOCKED_MARK_REACH = 0.26;
const BLOCKED_MARK_WIDTH = 0.13;
const BLOCKED_MARK_OUTLINE_WIDTH = 0.25;


const blockedMarkStrokes = (
  <>
    <line
      x1={-BLOCKED_MARK_REACH}
      y1={-BLOCKED_MARK_REACH}
      x2={BLOCKED_MARK_REACH}
      y2={BLOCKED_MARK_REACH}
    />
    <line
      x1={-BLOCKED_MARK_REACH}
      y1={BLOCKED_MARK_REACH}
      x2={BLOCKED_MARK_REACH}
      y2={-BLOCKED_MARK_REACH}
    />
  </>
);

function getCellCenter(size: number, cell: number): { x: number; y: number } {
  const { row, column } = getHitofudePuzzleCellPosition(size, cell);
  return { x: column + 0.5, y: row + 0.5 };
}


export const hitofudePuzzleFigureParts = {
  outline: "data-outline",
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
  blockedCell = null,
  ref,
}: HitofudePuzzleFigureProps) {
  const { size } = board;
  const lastProgressIndex = Math.max(
    1,
    listHitofudePuzzleOpenCells(board).length - 1,
  );
  function progressAt(index: number) {
    return index / lastProgressIndex;
  }
  const visitedOrder = new Map(path.map((cell, index) => [cell, index]));
  const start = getCellCenter(size, board.start);
  const headIndex = path.length - 1;
  const head = getCellCenter(size, path[headIndex] ?? board.start);
  const headColor = getPathColor(progressAt(headIndex));
  const centers = path.map((cell) => getCellCenter(size, cell));
  const blockedMarkCenter =
    blockedCell === null ? null : getCellCenter(size, blockedCell);

  return (
    <svg
      ref={ref}
      viewBox={`0 0 ${size} ${size}`}
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 size-full overflow-visible",
        hitofudePuzzleToneClassNames.pathColorVariables,
      )}
    >
      {listHitofudePuzzleOpenCells(board).map((cell) => {
        const { row, column } = getHitofudePuzzleCellPosition(size, cell);
        const order = visitedOrder.get(cell);
        return (
          <rect
            key={cell}
            x={column}
            y={row}
            width={1}
            height={1}
            vectorEffect="non-scaling-stroke"
            className={cn(
              hitofudePuzzleToneClassNames.gridLine,
              order === undefined && hitofudePuzzleToneClassNames.unvisitedCell,
            )}
            style={
              order === undefined
                ? undefined
                : { fill: getVisitedCellColor(progressAt(order)) }
            }
          />
        );
      })}
      <path
        {...{ [hitofudePuzzleFigureParts.outline]: "" }}
        d={formatHitofudePuzzleOutlinePath(
          listHitofudePuzzleOutlineEdges(board),
        )}
        fill="none"
        // 外形は辺ごとの線分なので、線端を四角く伸ばして角の継ぎ目を埋める。
        strokeLinecap="square"
        vectorEffect="non-scaling-stroke"
        className={hitofudePuzzleToneClassNames.outline}
      />
      {centers.slice(1).map((to, index) => {
        const from = centers[index]!;
        return (
          <line

            // biome-ignore lint/suspicious/noArrayIndexKey: 道の線は並び順そのものが識別になる
            key={index}
            x1={from.x}
            y1={from.y}
            x2={to.x}
            y2={to.y}
            strokeWidth={PATH_LINE_WIDTH}
            strokeLinecap="round"
            style={{ stroke: getPathColor(progressAt(index + 0.5)) }}
          />
        );
      })}
      {solved ? (
        <polyline
          {...{ [hitofudePuzzleFigureParts.clearTrace]: "" }}
          points={centers.map(({ x, y }) => `${x},${y}`).join(" ")}
          pathLength={1}
          strokeDasharray="1 1"
          fill="none"
          strokeWidth={CLEAR_TRACE_WIDTH}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={hitofudePuzzleToneClassNames.clearTrace}
        />
      ) : null}
      <circle
        cx={start.x}
        cy={start.y}
        r={START_MARK_RADIUS}
        strokeWidth={START_MARK_OUTLINE_WIDTH}
        className={hitofudePuzzleToneClassNames.startMarkOutline}
        style={{ fill: getPathColor(0) }}
      />
      {solved ? (
        <g transform={`translate(${head.x} ${head.y})`}>
          <circle
            {...{ [hitofudePuzzleFigureParts.endMark]: "" }}
            r={END_MARK_RADIUS}
            strokeWidth={START_MARK_OUTLINE_WIDTH}
            className={hitofudePuzzleToneClassNames.startMarkOutline}
            style={{ fill: headColor }}
          />
        </g>
      ) : (
        <g transform={`translate(${head.x} ${head.y})`}>
          {/* 揺れは CSS の transform で動かすので、位置の transform 属性とは別の要素に置く。 */}
          <g {...{ [hitofudePuzzleFigureParts.head]: "" }}>
            {isDeadEnd ? (
              <>
                <circle
                  r={DEAD_END_HEAD_RADIUS}
                  className={hitofudePuzzleToneClassNames.deadEndHead}
                />
                <rect
                  x={-DEAD_END_BAR_HALF_LENGTH}
                  y={-DEAD_END_BAR_WIDTH / 2}
                  width={DEAD_END_BAR_HALF_LENGTH * 2}
                  height={DEAD_END_BAR_WIDTH}
                  className={hitofudePuzzleToneClassNames.deadEndBar}
                />
              </>
            ) : (
              <circle
                r={HEAD_RING_RADIUS}
                fill="none"
                strokeWidth={HEAD_RING_WIDTH}
                style={{ stroke: headColor }}
              />
            )}
          </g>
        </g>
      )}
      {blockedMarkCenter === null ? null : (
        <g
          {...{ [hitofudePuzzleFigureParts.blockedMark]: "" }}
          transform={`translate(${blockedMarkCenter.x} ${blockedMarkCenter.y})`}
          opacity={0}
          strokeLinecap="round"
        >
          <g
            strokeWidth={BLOCKED_MARK_OUTLINE_WIDTH}
            className={hitofudePuzzleToneClassNames.blockedMarkOutline}
          >
            {blockedMarkStrokes}
          </g>
          <g strokeWidth={BLOCKED_MARK_WIDTH} style={{ stroke: headColor }}>
            {blockedMarkStrokes}
          </g>
        </g>
      )}
    </svg>
  );
}
