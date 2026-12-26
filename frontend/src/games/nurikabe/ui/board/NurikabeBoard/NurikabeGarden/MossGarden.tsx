import { useId } from "react";

import { PlayRecessFilter } from "@/components/PlayRecessFilter";
import type { ClosedIsland } from "@/games/nurikabe/ui/board/NurikabeBoard/closed-islands";
import {
  CLOSED_ISLAND_ATTRIBUTE,
  MOSS_STEP_ATTRIBUTE,
} from "@/games/nurikabe/ui/board/NurikabeBoard/garden-attributes";
import {
  CELL_LENGTH,
  createGardenOutline,
} from "@/games/nurikabe/ui/board/NurikabeBoard/region-outline";

/** 隣り合うマスの苔の間に、下の砂が細い線になって透けないよう、マスより少し広く塗る。 */
const MOSS_OVERLAP = 1;

type MossGardenProps = {
  width: number;
  height: number;
  viewBox: string;
  island: ClosedIsland;
};

export function MossGarden({
  width,
  height,
  viewBox,
  island,
}: MossGardenProps) {
  const idPrefix = useId();
  const bedClipId = `${idPrefix}bed`;
  const recessId = `${idPrefix}recess`;
  const islandCells = new Set(island.cells.map(({ cellIndex }) => cellIndex));
  const bedPath = createGardenOutline(width, height, (cellIndex) =>
    islandCells.has(cellIndex),
  );
  const cellsInDrawing = island.cells.map(({ cellIndex, step }) => ({
    cellIndex,
    step,
    left: (cellIndex % width) * CELL_LENGTH,
    top: Math.floor(cellIndex / width) * CELL_LENGTH,
  }));
  const rulePath = cellsInDrawing
    .flatMap(({ cellIndex, left, top }) => [
      ...(cellIndex % width < width - 1 && islandCells.has(cellIndex + 1)
        ? [`M${left + CELL_LENGTH} ${top}v${CELL_LENGTH}`]
        : []),
      ...(islandCells.has(cellIndex + width)
        ? [`M${left} ${top + CELL_LENGTH}h${CELL_LENGTH}`]
        : []),
    ])
    .join("");

  return (
    <g {...{ [CLOSED_ISLAND_ATTRIBUTE]: island.clueCell }}>
      <PlayRecessFilter id={recessId} depth="shallow" unitsPerPixel={1} />
      {/* 影の深さを画素の長さで決めるので、盤の座標に縮める前の外側で掛ける。 */}
      <g filter={`url(#${recessId})`}>
        <svg aria-hidden="true" viewBox={viewBox}>
          <clipPath id={bedClipId}>
            <path d={bedPath} />
          </clipPath>
          <path d={bedPath} className="fill-play-board" />
          <g clipPath={`url(#${bedClipId})`}>
            {cellsInDrawing.map(({ cellIndex, step, left, top }) => (
              <rect
                key={cellIndex}
                {...{ [MOSS_STEP_ATTRIBUTE]: step }}
                x={left - MOSS_OVERLAP}
                y={top - MOSS_OVERLAP}
                width={CELL_LENGTH + MOSS_OVERLAP * 2}
                height={CELL_LENGTH + MOSS_OVERLAP * 2}
                className="origin-center fill-(--nurikabe-moss) [transform-box:fill-box]"
              />
            ))}
          </g>
          <path
            d={rulePath}
            strokeWidth="var(--border-width-play-rule)"
            vectorEffect="non-scaling-stroke"
            className="stroke-(--nurikabe-moss-rule)"
          />
        </svg>
      </g>
    </g>
  );
}
