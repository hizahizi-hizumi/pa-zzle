import type { FleetPuzzleOperation } from "@/games/fleet-puzzle/play/operation";
import { listFleetPuzzleLineCells } from "@/games/fleet-puzzle/puzzle/board";
import type { FleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";
import { getCellCenter } from "@/games/fleet-puzzle/ui/board/board-geometry";
import { getBlankClearOffsetMs } from "@/games/fleet-puzzle/ui/board/clear/clear-steps";
import type { FleetPuzzleCompletion } from "@/games/fleet-puzzle/ui/board/fleet-puzzle-completion";
import { WaterMark } from "@/games/fleet-puzzle/ui/board/WaterMark";
import { cn } from "@/lib/utils";

type FleetPuzzleSeaProps = {
  view: Pick<FleetPuzzleBoardView, "size" | "cells">;
  operation: FleetPuzzleOperation | null;
  completion: FleetPuzzleCompletion | null;
};

const SEA_FADE_DURATION_MS = 140;

function getCellRect(size: number, cellIndex: number) {
  return {
    x: cellIndex % size,
    y: Math.floor(cellIndex / size),
    width: 1,
    height: 1,
  };
}

/** 空白でないマスの海の面と、最初から見えているマスの面と、海と決めたマスの点。空白のマスには何も塗らず、後ろの背景を見せる。 */
export function FleetPuzzleSea({
  view: { size, cells },
  operation,
  completion,
}: FleetPuzzleSeaProps) {
  const clearedBlankCells = new Set(completion?.blankCellIndices);

  function getFillMotionAttributes(cellIndex: number) {
    return completion === null &&
      operation?.type === "line-filled" &&
      operation.cellIndices.includes(cellIndex)
      ? {
          "data-motion": "blank-clearing",
          "data-motion-order": listFleetPuzzleLineCells(
            size,
            operation.line,
          ).indexOf(cellIndex),
        }
      : {};
  }

  function getClearAttributes(cellIndex: number) {
    return completion && clearedBlankCells.has(cellIndex)
      ? {
          "data-clear-part": "blank",
          "data-clear-offset": getBlankClearOffsetMs(
            size,
            completion.originCellIndex,
            cellIndex,
          ),
        }
      : {};
  }

  return cells.map(({ mark, given }, cellIndex) => (
    // 行・列を順に海へ変える動きと、マスごとの移り変わりは、同時に進んで途中で戻ることもあるので、要素を分けて濃さを掛け合わせる。
    // biome-ignore lint/suspicious/noArrayIndexKey: マスの番号は盤面の中で変わらない。
    <g key={cellIndex} {...getFillMotionAttributes(cellIndex)}>
      <g
        className={cn(
          completion === null &&
            "transition-opacity ease-standard motion-reduce:transition-none",
          mark === null && "opacity-0",
        )}
        style={{ transitionDuration: `${SEA_FADE_DURATION_MS}ms` }}
      >
        <rect
          {...getClearAttributes(cellIndex)}
          {...getCellRect(size, cellIndex)}
          // マスの継ぎ目に後ろの背景を透けさせない。重ねて描くと、薄れる途中で重なった所だけ濃くなって線に見える。
          shapeRendering="crispEdges"
          className="fill-(--sea-water)"
        />
        <g
          data-clear-part="chart"
          className={completion ? "opacity-0" : undefined}
        >
          {given === null ? null : (
            <rect
              {...getCellRect(size, cellIndex)}
              // 下の海の縁を、面のまわりに覗かせない。
              shapeRendering="crispEdges"
              className={
                given === "water"
                  ? "fill-(--sea-given-water)"
                  : "fill-(--sea-given-ship)"
              }
            />
          )}
          {mark === "water" && !clearedBlankCells.has(cellIndex) ? (
            <WaterMark center={getCellCenter(size, cellIndex)} />
          ) : null}
        </g>
      </g>
    </g>
  ));
}
