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
  getPaperPath,
} from "@/games/hitofude-puzzle/ui/board/board-paper";
import {
  type BrushPoint,
  getBrushStrokePath,
  getNibPath,
} from "@/games/hitofude-puzzle/ui/board/brush-stroke";
import { cn } from "@/lib/utils";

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
const START_MARK_SCALE = 0.6;
/** 完成した道を走る光と印がつながって見えないよう、印の周りに墨を残す幅。 */
const START_MARK_GAP = 0.06;
/** 始点の印が墨の中に収まるだけ、始点の手前から筆を入れる。 */
const START_LEAD_IN = 0.13;
const HEAD_SCALE = 1.2;
/** まだ引いていないときに、先端の周りに見える墨の幅。 */
const START_INK_WIDTH = 0.1;
const HELD_HEAD_PX = { lift: 2, shadowOffset: 6, shadowBlur: 5 } as const;
// 指を置いたままでも、行き止まりになったことに気づけるようにする。
const DEAD_END_HEAD_SCALE = 1.5;
const DEAD_END_HEAD_OUTLINE_WIDTH = 0.05;
const DEAD_END_BAR_HALF_LENGTH = 0.13;
const DEAD_END_BAR_WIDTH = 0.12;
// 下の道の色を残して光として読めるようにする。
const CLEAR_TRACE_WIDTH = 0.12;
const END_MARK_SCALE = 1.2;
const END_MARK_OUTLINE_WIDTH = 0.08;
// 短い表示でも見落とさず、道と重なっても識別できるようにする。
const BLOCKED_MARK_REACH = 0.26;
const BLOCKED_MARK_WIDTH = 0.13;
const BLOCKED_MARK_OUTLINE_WIDTH = 0.25;
const BLOCKED_MARK_PATH = `M${-BLOCKED_MARK_REACH} ${-BLOCKED_MARK_REACH}L${BLOCKED_MARK_REACH} ${BLOCKED_MARK_REACH}M${-BLOCKED_MARK_REACH} ${BLOCKED_MARK_REACH}L${BLOCKED_MARK_REACH} ${-BLOCKED_MARK_REACH}`;

const ORIGIN: BrushPoint = { x: 0, y: 0 };

function getCellCenter(size: number, cell: number): BrushPoint {
  const { row, column } = getHitofudePuzzleCellPosition(size, cell);
  return { x: column + 0.5, y: row + 0.5 };
}

function getStrokeStart(start: BrushPoint, next: BrushPoint): BrushPoint {
  return {
    x: start.x - (next.x - start.x) * START_LEAD_IN,
    y: start.y - (next.y - start.y) * START_LEAD_IN,
  };
}

/** 継ぎ目で縁が濃くならないよう、道の全体を1つの図形にする。 */
function getInkPath(centers: readonly BrushPoint[]): string {
  const [start = ORIGIN, next] = centers;
  if (next === undefined) {
    return getNibPath(start, HEAD_SCALE);
  }
  const points = [getStrokeStart(start, next), ...centers.slice(1)];
  return points
    .slice(1)
    .map((to, index) => getBrushStrokePath(points[index]!, to))
    .join("");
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
  const paperClipId = `hitofude-paper-${id}`;
  const heldHeadFilterId = `hitofude-held-head-${id}`;
  const unitsPerPixel = size / REFERENCE_BOARD_SIDE_PX;
  const start = getCellCenter(size, board.start);
  const head = getCellCenter(size, path.at(-1) ?? board.start);
  const centers = path.map((cell) => getCellCenter(size, cell));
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
        depth="shallow"
        unitsPerPixel={unitsPerPixel}
      />
      <path
        d={getPaperPath(board)}
        fillRule="evenodd"
        className={playPartStyles.board}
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
      <clipPath id={paperClipId}>
        <path d={getPaperPath(board)} clipRule="evenodd" />
      </clipPath>
      <path
        {...{ [hitofudePuzzleFigureParts.visitedCells]: "" }}
        d={getCellSquaresPath(size, path)}
        clipPath={`url(#${paperClipId})`}
        className="fill-play-own/14"
      />
      <path d={getGridPath(board)} className={playPartStyles.rule} />
      {outlined && (
        <path
          d={getOutlinePath(board)}
          strokeLinecap="square"
          className={playPartStyles.barrier}
        />
      )}
      <path
        {...{ [hitofudePuzzleFigureParts.stroke]: path.length }}
        d={getInkPath(centers)}
        strokeWidth={path.length > 1 ? undefined : START_INK_WIDTH * 2}
        className={cn("fill-play-own", path.length <= 1 && "stroke-play-own")}
      />
      {solved ? (
        <polyline
          {...{ [hitofudePuzzleFigureParts.clearTrace]: "" }}
          points={centers.map(({ x, y }) => `${x},${y}`).join(" ")}
          pathLength={1}
          strokeDasharray="1 1"
          strokeWidth={CLEAR_TRACE_WIDTH}
          className="fill-none stroke-play-touch/80"
        />
      ) : null}
      <path
        d={getNibPath(start, START_MARK_SCALE)}
        strokeWidth={START_MARK_GAP * 2}
        className={cn(
          playPartStyles.board,
          "stroke-play-own [paint-order:stroke]",
        )}
      />
      <g transform={`translate(${head.x} ${head.y})`}>
        {solved ? (
          <path
            {...{ [hitofudePuzzleFigureParts.endMark]: "" }}
            d={getNibPath(ORIGIN, END_MARK_SCALE)}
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
              <path
                d={getNibPath(
                  ORIGIN,
                  isDeadEnd ? DEAD_END_HEAD_SCALE : HEAD_SCALE,
                )}
                strokeLinejoin="round"
                strokeWidth={DEAD_END_HEAD_OUTLINE_WIDTH}
                filter={headHeld ? `url(#${heldHeadFilterId})` : undefined}
                className={
                  isDeadEnd
                    ? "fill-play-given stroke-play-touch"
                    : cn(playPartStyles.touch, headHeld && "stroke-1")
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
            className="stroke-play-board"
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
