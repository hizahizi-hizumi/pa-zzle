import { useId } from "react";

import type { ClosedIsland } from "@/games/nurikabe/ui/board/NurikabeBoard/closed-islands";
import {
  CELL_LENGTH,
  createRegionOutline,
  SHORE_RADIUS,
} from "@/games/nurikabe/ui/board/NurikabeBoard/region-outline";

export const CLOSED_ISLAND_ATTRIBUTE = "data-closed-island";
export const MOSS_STEP_ATTRIBUTE = "data-moss-step";

const KERB_WIDTH = 9;
const MOSS_BED_RADIUS = 6;

type MossIslandProps = {
  width: number;
  height: number;
  island: ClosedIsland;
};

/** 石の縁で囲んだ、1マスずつの苔。 */
export function MossIsland({ width, height, island }: MossIslandProps) {
  const bedClipId = `${useId()}bed`;
  const islandCells = new Set(island.cells.map(({ cellIndex }) => cellIndex));
  const kerbPath = createRegionOutline(
    width,
    height,
    (cellIndex) => islandCells.has(cellIndex),
    { radius: SHORE_RADIUS, flushToBoard: true },
  );
  const bedPath = createRegionOutline(
    width,
    height,
    (cellIndex) => islandCells.has(cellIndex),
    { inset: KERB_WIDTH, radius: MOSS_BED_RADIUS },
  );

  return (
    <g {...{ [CLOSED_ISLAND_ATTRIBUTE]: island.clueCell }}>
      <clipPath id={bedClipId}>
        <path d={bedPath} />
      </clipPath>
      <path d={kerbPath} className="fill-(--nurikabe-stone)" />
      <path d={bedPath} className="fill-(--nurikabe-moss-deep)" />
      <g clipPath={`url(#${bedClipId})`}>
        {island.cells.map(({ cellIndex, step }) => (
          <g
            key={cellIndex}
            transform={`translate(${(cellIndex % width) * CELL_LENGTH} ${Math.floor(cellIndex / width) * CELL_LENGTH})`}
          >
            <g
              {...{ [MOSS_STEP_ATTRIBUTE]: step }}
              className="origin-center [transform-box:fill-box]"
            >
              <rect
                x="3"
                y="3"
                width="94"
                height="94"
                rx="12"
                className="fill-(--nurikabe-moss)"
              />
              <path
                d="M14 26q6-9 12 0M74 24q6-9 12 0M14 84q6-9 12 0M74 86q6-9 12 0M44 18q6-9 12 0"
                fill="none"
                strokeWidth="5"
                strokeLinecap="round"
                className="stroke-(--nurikabe-moss-tip)"
              />
            </g>
          </g>
        ))}
      </g>
    </g>
  );
}
