import { Fragment } from "react";

import type { FleetPuzzleOperation } from "@/games/fleet-puzzle/play/operation";
import { listFleetPuzzleLineCells } from "@/games/fleet-puzzle/puzzle/board";
import type { FleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";
import { listFleetPuzzleShipGroups } from "@/games/fleet-puzzle/puzzle/ships";
import { getBlankPath } from "@/games/fleet-puzzle/ui/board/blank-path";
import {
  getCellCenter,
  getChartViewBox,
} from "@/games/fleet-puzzle/ui/board/board-geometry";
import {
  getBlankClearOffsetMs,
  getClearStepOffsetMs,
  getShipClearSteps,
} from "@/games/fleet-puzzle/ui/board/clear/clear-steps";
import { FleetPuzzleBlankCells } from "@/games/fleet-puzzle/ui/board/FleetPuzzleBoard/FleetPuzzleBlankCells";
import { FleetPuzzleGivenLock } from "@/games/fleet-puzzle/ui/board/FleetPuzzleBoard/FleetPuzzleGivenLock";
import { FleetPuzzleViolationMarks } from "@/games/fleet-puzzle/ui/board/FleetPuzzleBoard/FleetPuzzleViolationMarks";
import { FleetPuzzleViolationOutlines } from "@/games/fleet-puzzle/ui/board/FleetPuzzleBoard/FleetPuzzleViolationOutlines";
import { FleetPuzzleShip } from "@/games/fleet-puzzle/ui/board/FleetPuzzleShip";
import { FleetPuzzleShipPieceShape } from "@/games/fleet-puzzle/ui/board/FleetPuzzleShipPieceShape";
import type { FleetPuzzleCompletion } from "@/games/fleet-puzzle/ui/board/fleet-puzzle-completion";
import { getShipPiece } from "@/games/fleet-puzzle/ui/board/ship-piece";
import { WaterMark } from "@/games/fleet-puzzle/ui/board/WaterMark";
import { cn } from "@/lib/utils";

type FleetPuzzleChartProps = {
  view: FleetPuzzleBoardView;
  operation: FleetPuzzleOperation | null;
  completion: FleetPuzzleCompletion | null;
};

const SHINE_GRADIENT_ID = "fleet-puzzle-shine";
const SHINE_CLIP_ID = "fleet-puzzle-shine-area";
// 背景の斜めの境目と同じく、左上から右下へ、横1に対して縦3で下りる傾き。
const SHINE_SLANT_DEGREES = 18.4;
const SHINE_WIDTH_RATIO = 0.6;

type FleetPuzzleGridLinesProps = { size: number; hidden: boolean };

/** マスの境い目。SVG の線は画素の端数で濃さが線ごとに変わるので、画素にそろって描かれる要素の境界線で引く。 */
function FleetPuzzleGridLines({ size, hidden }: FleetPuzzleGridLinesProps) {
  const offsets = Array.from(
    { length: size - 1 },
    (_, index) =>
      `calc(100% * ${index + 1} / ${size} - var(--border-width-play-rule) / 2)`,
  );
  return (
    <div
      aria-hidden="true"
      data-clear-part="chart"
      className={cn(
        "pointer-events-none absolute inset-0",
        hidden && "opacity-0",
      )}
    >
      <div className="absolute inset-0">
        {offsets.map((offset) => (
          <Fragment key={offset}>
            <div
              className="absolute inset-y-0 border-play-rule border-l-(length:--border-width-play-rule)"
              style={{ left: offset }}
            />
            <div
              className="absolute inset-x-0 border-play-rule border-t-(length:--border-width-play-rule)"
              style={{ top: offset }}
            />
          </Fragment>
        ))}
      </div>
    </div>
  );
}

/** 空白・海・船を、マス幅を 1 とした絵に描く。 */
export function FleetPuzzleChart({
  view,
  operation,
  completion,
}: FleetPuzzleChartProps) {
  const { size, cells } = view;
  const completed = completion !== null;
  const blankCells = new Set(
    completion?.blankCellIndices ??
      cells.flatMap(({ mark }, cellIndex) =>
        mark === null ? [cellIndex] : [],
      ),
  );
  const shipGroups = listFleetPuzzleShipGroups(
    size,
    cells.map(({ ship }) => ship),
  );
  const shipClearSteps =
    completion &&
    getShipClearSteps(size, completion.originCellIndex, shipGroups);

  const filled = operation?.type === "line-filled" ? operation : null;
  const blankBeforeFill = new Set([
    ...blankCells,
    ...(filled?.cellIndices ?? []),
  ]);
  const placedCell =
    operation?.type === "ship-placed"
      ? operation.cellIndices.at(-1)
      : undefined;
  const placedCenter =
    placedCell === undefined ? null : getCellCenter(size, placedCell);
  const chartClassName = completed ? "opacity-0" : undefined;

  return (
    <>
      <svg
        aria-hidden="true"
        viewBox={getChartViewBox(size)}
        className="pointer-events-none absolute inset-0 size-full"
      >
        <rect width={size} height={size} className="fill-(--sea-water)" />
        <g data-clear-part="chart" className={chartClassName}>
          {cells.map(({ given }, cellIndex) =>
            given === null ? null : (
              <rect
                // biome-ignore lint/suspicious/noArrayIndexKey: マスの番号は盤面の中で変わらない。
                key={cellIndex}
                x={cellIndex % size}
                y={Math.floor(cellIndex / size)}
                width={1}
                height={1}
                className={
                  given === "water"
                    ? "fill-(--sea-given-water)"
                    : "fill-(--sea-given-ship)"
                }
              />
            ),
          )}
          {cells.map(({ mark }, cellIndex) =>
            mark === "water" && !blankCells.has(cellIndex) ? (
              <WaterMark
                // biome-ignore lint/suspicious/noArrayIndexKey: マスの番号は盤面の中で変わらない。
                key={cellIndex}
                center={getCellCenter(size, cellIndex)}
              />
            ) : null,
          )}
        </g>
        {completion ? (
          [...blankCells].map((cellIndex) => (
            <path
              key={cellIndex}
              data-clear-part="blank"
              data-clear-offset={getBlankClearOffsetMs(
                size,
                completion.originCellIndex,
                cellIndex,
              )}
              d={getBlankPath(size, blankCells, cellIndex)}
              // マスの継ぎ目に下の海を透けさせない。重ねて描くと、薄れる途中で重なった所だけ濃く残って線に見える。
              shapeRendering="crispEdges"
              className="fill-play-ground opacity-0"
            />
          ))
        ) : (
          <FleetPuzzleBlankCells view={view} />
        )}
        {!completed &&
          filled?.cellIndices.map((cellIndex) => (
            <path
              key={`${filled.id}:${cellIndex}`}
              data-motion="blank-clearing"
              data-motion-order={listFleetPuzzleLineCells(
                size,
                filled.line,
              ).indexOf(cellIndex)}
              d={getBlankPath(size, blankBeforeFill, cellIndex)}
              className="fill-play-ground opacity-0"
            />
          ))}
      </svg>
      <FleetPuzzleGridLines size={size} hidden={completed} />
      <svg
        aria-hidden="true"
        viewBox={getChartViewBox(size)}
        className="pointer-events-none absolute inset-0 size-full overflow-visible"
      >
        {completed && (
          <>
            <defs>
              <linearGradient id={SHINE_GRADIENT_ID}>
                <stop offset="0" stopColor="white" stopOpacity="0" />
                <stop offset="0.5" stopColor="white" />
                <stop offset="1" stopColor="white" stopOpacity="0" />
              </linearGradient>
              <clipPath id={SHINE_CLIP_ID}>
                <rect width={size} height={size} />
              </clipPath>
            </defs>
            <g clipPath={`url(#${SHINE_CLIP_ID})`}>
              <g transform={`skewX(${SHINE_SLANT_DEGREES})`}>
                <rect
                  data-clear-part="shine"
                  width={size * SHINE_WIDTH_RATIO}
                  height={size}
                  fill={`url(#${SHINE_GRADIENT_ID})`}
                  className="opacity-0 [transform-box:fill-box]"
                />
              </g>
            </g>
          </>
        )}
        {!completed && placedCenter && operation && (
          <circle
            key={operation.id}
            data-motion="ripple"
            cx={placedCenter.x}
            cy={placedCenter.y}
            r={0.5}
            className="origin-center fill-none stroke-(--sea-water) opacity-0 [transform-box:fill-box]"
            strokeWidth={0.05}
          />
        )}
        <FleetPuzzleViolationOutlines view={view} />
        {shipGroups.map(function renderShip(cellIndices, order) {
          const clearOffsetMs = getClearStepOffsetMs(
            shipClearSteps?.[order] ?? 0,
          );
          return (
            <g key={cellIndices[0]}>
              {completed && (
                <g
                  data-clear-part="ring"
                  data-clear-offset={clearOffsetMs}
                  className="fill-none stroke-(--sea-mark) opacity-0"
                >
                  {cellIndices.map(function renderRing(cellIndex) {
                    const ship = cells[cellIndex]?.ship;
                    const { x, y } = getCellCenter(size, cellIndex);
                    return ship ? (
                      <g key={cellIndex} transform={`translate(${x} ${y})`}>
                        <FleetPuzzleShipPieceShape
                          piece={getShipPiece(ship)}
                          part="edge"
                        />
                      </g>
                    ) : null;
                  })}
                </g>
              )}
              <g
                data-clear-part="ship"
                data-clear-offset={clearOffsetMs}
                className="origin-center [transform-box:fill-box]"
              >
                <FleetPuzzleShip view={view} cellIndices={cellIndices} />
              </g>
            </g>
          );
        })}
        <FleetPuzzleViolationMarks view={view} />
        {operation?.type === "line-rejected" && (
          <rect
            key={operation.id}
            data-motion="line-outline"
            x={
              operation.line.axis === "row" ? 0.06 : operation.line.index + 0.06
            }
            y={
              operation.line.axis === "row" ? operation.line.index + 0.06 : 0.06
            }
            width={operation.line.axis === "row" ? size - 0.12 : 0.88}
            height={operation.line.axis === "row" ? 0.88 : size - 0.12}
            className="fill-none stroke-play-given opacity-0"
            strokeWidth={0.07}
          />
        )}
        {operation?.type === "given-pressed" && (
          <FleetPuzzleGivenLock
            key={operation.id}
            center={getCellCenter(size, operation.cellIndex)}
          />
        )}
      </svg>
    </>
  );
}
