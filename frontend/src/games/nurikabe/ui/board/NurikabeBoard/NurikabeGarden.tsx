import { useId } from "react";

import type { NurikabeCellView } from "@/games/nurikabe/session/session";
import type { ClosedIsland } from "@/games/nurikabe/ui/board/NurikabeBoard/closed-islands";
import { MossGarden } from "@/games/nurikabe/ui/board/NurikabeBoard/NurikabeGarden/MossGarden";
import { TiledWall } from "@/games/nurikabe/ui/board/NurikabeBoard/NurikabeGarden/TiledWall";
import {
  CELL_LENGTH,
  createRegionOutline,
  WALL_CORNER_RADIUS,
} from "@/games/nurikabe/ui/board/NurikabeBoard/region-outline";
import {
  createGrainTextureUrl,
  GRAIN_TEXTURE_SIZE,
} from "@/games/nurikabe/ui/grain-texture";

const sandGrainUrl = createGrainTextureUrl({
  color: [0.2, 0.15, 0.1],
  frequency: 0.8,
});

type NurikabeGardenProps = {
  width: number;
  height: number;
  cells: readonly NurikabeCellView[];
  closedIslands: readonly ClosedIsland[];
  solved: boolean;
};

/** 砂の地・土塀・苔の庭・違反の赤。隣り合うマスをまたいで1つの形になるので、マスごとではなく盤面に1枚で描く。 */
export function NurikabeGarden({
  width,
  height,
  cells,
  closedIslands,
  solved,
}: NurikabeGardenProps) {
  const idPrefix = useId();
  const drawingWidth = width * CELL_LENGTH;
  const drawingHeight = height * CELL_LENGTH;
  const violationClipId = `${idPrefix}violation`;
  const grainId = `${idPrefix}grain`;

  function isWall(cellIndex: number): boolean {
    return cells[cellIndex]?.cell === "sea";
  }

  function isViolating(cellIndex: number): boolean {
    return !solved && (cells[cellIndex]?.violating ?? false);
  }

  const violatingGardenPath = createRegionOutline(
    width,
    height,
    (cellIndex) => !isWall(cellIndex) && isViolating(cellIndex),
    { radius: WALL_CORNER_RADIUS, flushToBoard: true },
  );
  const rulePath = createRulePath(width, height);

  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${drawingWidth} ${drawingHeight}`}
      className="pointer-events-none absolute inset-0 size-full"
    >
      <defs>
        <clipPath id={violationClipId}>
          <path d={violatingGardenPath} />
        </clipPath>
        <pattern
          id={grainId}
          width={GRAIN_TEXTURE_SIZE * 2}
          height={GRAIN_TEXTURE_SIZE * 2}
          patternUnits="userSpaceOnUse"
        >
          <image
            href={sandGrainUrl}
            width={GRAIN_TEXTURE_SIZE * 2}
            height={GRAIN_TEXTURE_SIZE * 2}
          />
        </pattern>
      </defs>
      <rect
        width={drawingWidth}
        height={drawingHeight}
        className="fill-(--nurikabe-sand)"
      />
      <path d={violatingGardenPath} className="fill-(--nurikabe-shu-sand)" />
      <rect
        width={drawingWidth}
        height={drawingHeight}
        fill={`url(#${grainId})`}
        opacity={0.35}
      />
      <path
        d={rulePath}
        strokeWidth={4}
        className="stroke-(--nurikabe-sand-rule)"
      />
      <path
        d={rulePath}
        strokeWidth={4}
        clipPath={`url(#${violationClipId})`}
        className="stroke-(--nurikabe-shu-rule)"
      />
      <TiledWall
        width={width}
        height={height}
        isWall={isWall}
        isViolating={isViolating}
        rulePath={rulePath}
      />
      {closedIslands.map((island) => (
        <MossGarden
          key={island.clueCell}
          width={width}
          height={height}
          island={island}
        />
      ))}
    </svg>
  );
}

function createRulePath(width: number, height: number): string {
  const columns = Array.from(
    { length: width - 1 },
    (_, index) => `M${(index + 1) * CELL_LENGTH} 0V${height * CELL_LENGTH}`,
  );
  const rows = Array.from(
    { length: height - 1 },
    (_, index) => `M0 ${(index + 1) * CELL_LENGTH}H${width * CELL_LENGTH}`,
  );
  return [...columns, ...rows].join("");
}
