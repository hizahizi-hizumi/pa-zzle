import type { FleetPuzzleBoardView } from "@/games/fleet-puzzle/puzzle/board-view";
import { getCellCenter } from "@/games/fleet-puzzle/ui/board/board-geometry";
import { WaterMark } from "@/games/fleet-puzzle/ui/board/WaterMark";

type FleetPuzzleSeaProps = {
  view: Pick<FleetPuzzleBoardView, "size" | "cells">;
  completed: boolean;
};

function getCellRect(size: number, cellIndex: number) {
  return {
    x: cellIndex % size,
    y: Math.floor(cellIndex / size),
    width: 1,
    height: 1,
  };
}

/** 空白でないマスの海の面と、最初から見えているマスの面と、海と決めたマスの点。空白のマスには何も塗らず、後ろの背景を見せる。完成したら、全体をひと続きの海で覆う。 */
export function FleetPuzzleSea({
  view: { size, cells },
  completed,
}: FleetPuzzleSeaProps) {
  return (
    // マスの継ぎ目に後ろの背景を透けさせない。
    <g shapeRendering="crispEdges">
      {cells.map(function renderCell({ mark, given }, cellIndex) {
        return mark === null ? null : (
          // biome-ignore lint/suspicious/noArrayIndexKey: マスの番号は盤面の中で変わらない。
          <g key={cellIndex}>
            <rect
              {...getCellRect(size, cellIndex)}
              className="fill-(--sea-water)"
            />
            {given === null ? null : (
              <rect
                {...getCellRect(size, cellIndex)}
                className={
                  given === "water"
                    ? "fill-(--sea-given-water)"
                    : "fill-(--sea-given-ship)"
                }
              />
            )}
            {mark === "water" ? (
              <g data-placed-mark={cellIndex} shapeRendering="auto">
                <WaterMark center={getCellCenter(size, cellIndex)} />
              </g>
            ) : null}
          </g>
        );
      })}
      {completed && (
        <rect
          data-clear="appear"
          width={size}
          height={size}
          className="fill-(--sea-water)"
        />
      )}
    </g>
  );
}
