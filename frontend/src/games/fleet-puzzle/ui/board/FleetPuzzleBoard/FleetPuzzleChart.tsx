import { Fragment } from "react";

import type { FleetPuzzleOperation } from "@/games/fleet-puzzle/play/operation";
import type { FleetPuzzleShipDecision } from "@/games/fleet-puzzle/play/ship-decision";
import { listFleetPuzzleLineCells } from "@/games/fleet-puzzle/puzzle/board";
import type { FleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";
import {
  getCellCenter,
  getChartViewBox,
} from "@/games/fleet-puzzle/ui/board/board-geometry";
import {
  getClearStepOffsetMs,
  getMistPassingMs,
  planClear,
} from "@/games/fleet-puzzle/ui/board/clear/clear-steps";
import { FleetPuzzleGivenLock } from "@/games/fleet-puzzle/ui/board/FleetPuzzleBoard/FleetPuzzleGivenLock";
import { FleetPuzzleMist } from "@/games/fleet-puzzle/ui/board/FleetPuzzleBoard/FleetPuzzleMist";
import { FleetPuzzleMistOpening } from "@/games/fleet-puzzle/ui/board/FleetPuzzleBoard/FleetPuzzleMistOpening";
import { FleetPuzzleShipReveal } from "@/games/fleet-puzzle/ui/board/FleetPuzzleBoard/FleetPuzzleShipReveal";
import { FleetPuzzleShipWave } from "@/games/fleet-puzzle/ui/board/FleetPuzzleBoard/FleetPuzzleShipWave";
import { FleetPuzzleViolationMarks } from "@/games/fleet-puzzle/ui/board/FleetPuzzleBoard/FleetPuzzleViolationMarks";
import { FleetPuzzleViolationOutlines } from "@/games/fleet-puzzle/ui/board/FleetPuzzleBoard/FleetPuzzleViolationOutlines";
import { getShipWaveDelayMs } from "@/games/fleet-puzzle/ui/board/FleetPuzzleBoard/ship-reveal-motion";
import { FleetPuzzleShip } from "@/games/fleet-puzzle/ui/board/FleetPuzzleShip";
import { FleetPuzzleShipPieceShape } from "@/games/fleet-puzzle/ui/board/FleetPuzzleShipPieceShape";
import type { FleetPuzzleCompletion } from "@/games/fleet-puzzle/ui/board/fleet-puzzle-completion";
import { getMistPath } from "@/games/fleet-puzzle/ui/board/mist-path";
import { listShipGroups } from "@/games/fleet-puzzle/ui/board/ship-groups";
import { getShipPiece } from "@/games/fleet-puzzle/ui/board/ship-piece";
import { cn } from "@/lib/utils";

type FleetPuzzleChartProps = {
  view: FleetPuzzleBoardView;
  operation: FleetPuzzleOperation | null;
  shipDecision: FleetPuzzleShipDecision | null;
  completion: FleetPuzzleCompletion | null;
};

const SUNLIGHT_GRADIENT_ID = "fleet-puzzle-sunlight";
const SUNLIGHT_SLANT_DEGREES = -18;
const SUNLIGHT_WIDTH_RATIO = 0.6;

function getGlintPath({ x, y }: { x: number; y: number }): string {
  return `M${x - 0.22} ${y - 0.06}h.26M${x - 0.02} ${y + 0.1}h.24`;
}

/** 完成した海の照り返しを置くか。縦2・横3マスの区画に1つずつ、区画ごとに違う所へ置き、並んで見えないようにする。 */
function isOpenSeaGlint(size: number, cellIndex: number): boolean {
  const row = Math.floor(cellIndex / size);
  const blockRow = Math.floor(row / 2);
  const shiftedColumn = (cellIndex % size) + blockRow;
  const blockColumn = Math.floor(shiftedColumn / 3);
  const positionInBlock = (row % 2) * 3 + (shiftedColumn % 3);
  return (
    positionInBlock ===
    (blockRow * 5 + blockColumn * 2 + blockRow * blockColumn * 3 + 1) % 6
  );
}

type FleetPuzzleGridLinesProps = { size: number; hidden: boolean };

/** マスの境い目。SVG の線は画素の端数で濃さが線ごとに変わるので、画素にそろって描かれる要素の箱で引く。 */
function FleetPuzzleGridLines({ size, hidden }: FleetPuzzleGridLinesProps) {
  const offsets = Array.from(
    { length: size - 1 },
    (_, index) => `calc(100% * ${index + 1} / ${size} - 0.5px)`,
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
      <div className="absolute inset-0 opacity-45">
        {offsets.map((offset) => (
          <Fragment key={offset}>
            <div
              className="absolute inset-y-0 w-px bg-(--sea-mist-line)"
              style={{ left: offset }}
            />
            <div
              className="absolute inset-x-0 h-px bg-(--sea-mist-line)"
              style={{ top: offset }}
            />
          </Fragment>
        ))}
      </div>
    </div>
  );
}

/** 霧・海・船を、マス幅を 1 とした絵に描く。 */
export function FleetPuzzleChart({
  view,
  operation,
  shipDecision,
  completion,
}: FleetPuzzleChartProps) {
  const { size, cells } = view;
  const completed = completion !== null;
  const mistCells = new Set(
    completion?.mistCellIndices ??
      cells.flatMap(({ mark }, cellIndex) =>
        mark === null ? [cellIndex] : [],
      ),
  );
  const shipGroups = listShipGroups(view);
  const clearPlan =
    completion && planClear(size, completion.originCellIndex, shipGroups);
  // 次の操作で崩れた船には、前の知らせの動きを重ねない。
  const decidedShips = completed
    ? []
    : (shipDecision?.ships ?? []).filter((ship) =>
        ship.every((cellIndex) => cells[cellIndex]?.ship?.found),
      );
  const filled = operation?.type === "line-filled" ? operation : null;
  const mistBeforeFill = new Set([
    ...mistCells,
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
                className="fill-(--sea-given-water)"
              />
            ),
          )}
          {cells.map(({ mark }, cellIndex) =>
            mark === "water" && !mistCells.has(cellIndex) ? (
              <path
                // biome-ignore lint/suspicious/noArrayIndexKey: マスの番号は盤面の中で変わらない。
                key={cellIndex}
                d={getGlintPath(getCellCenter(size, cellIndex))}
                className="stroke-(--sea-glint)"
                strokeWidth={0.055}
                strokeLinecap="round"
              />
            ) : null,
          )}
        </g>
        {completion && clearPlan ? (
          <>
            <path
              data-clear-part="mist"
              d={[...mistCells]
                .map((cellIndex) => getMistPath(size, mistCells, cellIndex))
                .join("")}
              className="fill-(--sea-mist) opacity-0"
            />
            <FleetPuzzleMistOpening
              center={getCellCenter(size, completion.originCellIndex)}
              frames={clearPlan.openingFrames}
            />
            {cells.map(({ ship }, cellIndex) =>
              ship === null && isOpenSeaGlint(size, cellIndex) ? (
                <path
                  // biome-ignore lint/suspicious/noArrayIndexKey: マスの番号は盤面の中で変わらない。
                  key={cellIndex}
                  data-clear-part="open-sea"
                  data-clear-offset={getMistPassingMs(
                    size,
                    completion.originCellIndex,
                    clearPlan.openingFrames,
                    cellIndex,
                  )}
                  d={getGlintPath(getCellCenter(size, cellIndex))}
                  className="stroke-(--sea-glint)"
                  strokeWidth={0.06}
                  strokeLinecap="round"
                />
              ) : null,
            )}
          </>
        ) : (
          <FleetPuzzleMist view={view} />
        )}
        {!completed &&
          filled?.cellIndices.map((cellIndex) => (
            <path
              key={`${filled.id}:${cellIndex}`}
              data-motion="mist-clearing"
              data-motion-order={listFleetPuzzleLineCells(
                size,
                filled.line,
              ).indexOf(cellIndex)}
              d={getMistPath(size, mistBeforeFill, cellIndex)}
              className="fill-(--sea-mist) opacity-0"
            />
          ))}
      </svg>
      <FleetPuzzleGridLines size={size} hidden={completed} />
      <svg
        aria-hidden="true"
        viewBox={getChartViewBox(size)}
        className="pointer-events-none absolute inset-0 size-full"
      >
        {!completed && placedCenter && operation && (
          <circle
            key={operation.id}
            data-motion="ripple"
            cx={placedCenter.x}
            cy={placedCenter.y}
            r={0.5}
            className="origin-center fill-none stroke-(--sea-hull) opacity-0 [transform-box:fill-box]"
            strokeWidth={0.05}
          />
        )}
        {shipDecision &&
          decidedShips.map((cellIndices) => (
            <FleetPuzzleShipWave
              key={`${shipDecision.id}:${cellIndices[0]}`}
              view={view}
              cellIndices={cellIndices}
              delayMs={getShipWaveDelayMs(
                size,
                cellIndices,
                shipDecision,
                operation,
              )}
            />
          ))}
        <FleetPuzzleViolationOutlines view={view} />
        {shipGroups.map(function renderShip(cellIndices, order) {
          const clearOffsetMs = getClearStepOffsetMs(
            clearPlan?.shipSteps[order] ?? 0,
          );
          return (
            <g key={cellIndices[0]}>
              {completed && (
                <g
                  data-clear-part="wake"
                  data-clear-offset={clearOffsetMs}
                  className="fill-none stroke-(--sea-glint) opacity-0"
                >
                  {cellIndices.map(function renderWake(cellIndex) {
                    const ship = cells[cellIndex]?.ship;
                    const { x, y } = getCellCenter(size, cellIndex);
                    return ship ? (
                      <g key={cellIndex} transform={`translate(${x} ${y})`}>
                        <FleetPuzzleShipPieceShape
                          piece={getShipPiece(ship)}
                          layer="hull"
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
            rx={0.2}
            className="fill-none stroke-(--sea-ink) opacity-0"
            strokeWidth={0.07}
          />
        )}
        {operation?.type === "given-pressed" && (
          <FleetPuzzleGivenLock
            key={operation.id}
            center={getCellCenter(size, operation.cellIndex)}
          />
        )}
        {completed && (
          <>
            <defs>
              <linearGradient id={SUNLIGHT_GRADIENT_ID}>
                <stop offset="0" stopColor="#fff3d6" stopOpacity="0" />
                <stop offset="0.5" stopColor="#fff3d6" />
                <stop offset="1" stopColor="#fff3d6" stopOpacity="0" />
              </linearGradient>
            </defs>
            <g transform={`skewX(${SUNLIGHT_SLANT_DEGREES})`}>
              <rect
                data-clear-part="sunlight"
                width={size * SUNLIGHT_WIDTH_RATIO}
                height={size}
                fill={`url(#${SUNLIGHT_GRADIENT_ID})`}
                className="opacity-0 [transform-box:fill-box]"
              />
            </g>
          </>
        )}
      </svg>
      {decidedShips.map((cellIndices) => (
        <FleetPuzzleShipReveal
          key={`${shipDecision?.id}:${cellIndices[0]}`}
          view={view}
          cellIndices={cellIndices}
        />
      ))}
    </>
  );
}
