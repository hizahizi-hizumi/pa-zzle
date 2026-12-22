import { useId } from "react";

import type { NurikabeCellView } from "@/games/nurikabe/session/session";
import type { ClosedIsland } from "@/games/nurikabe/ui/board/NurikabeBoard/closed-islands";
import { MossIsland } from "@/games/nurikabe/ui/board/NurikabeBoard/NurikabeGarden/MossIsland";
import { RakedSand } from "@/games/nurikabe/ui/board/NurikabeBoard/NurikabeGarden/RakedSand";
import {
  CELL_LENGTH,
  createRegionOutline,
  SHORE_RADIUS,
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

/** 白砂・砂の筋・苔の島・違反の赤。隣り合うマスをまたいで1つの形になるので、マスごとではなく盤面に1枚で描く。 */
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
  const seaClipId = `${idPrefix}sea`;
  const violationClipId = `${idPrefix}violation`;
  const grainId = `${idPrefix}grain`;

  function isSea(cellIndex: number): boolean {
    return cells[cellIndex]?.cell === "sea";
  }

  function isViolating(cellIndex: number): boolean {
    return !solved && (cells[cellIndex]?.violating ?? false);
  }

  function getShorePath(includes: (cellIndex: number) => boolean): string {
    return createRegionOutline(width, height, includes, {
      radius: SHORE_RADIUS,
      flushToBoard: true,
    });
  }

  const seaPath = getShorePath(isSea);
  const violatingSeaPath = getShorePath(
    (cellIndex) => isSea(cellIndex) && isViolating(cellIndex),
  );
  const violatingIslandPath = getShorePath(
    (cellIndex) => !isSea(cellIndex) && isViolating(cellIndex),
  );
  const rulePath = createRulePath(width, height);

  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${drawingWidth} ${drawingHeight}`}
      className="pointer-events-none absolute inset-0 size-full"
    >
      <defs>
        <clipPath id={seaClipId}>
          <path d={seaPath} />
        </clipPath>
        <clipPath id={violationClipId}>
          <path d={violatingSeaPath + violatingIslandPath} />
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
      <path d={violatingIslandPath} className="fill-(--nurikabe-shu-sand)" />
      <RakedSand
        rippleShorePath={seaPath}
        filledAreaPath={seaPath}
        tone="calm"
      />
      <RakedSand
        rippleShorePath={seaPath}
        filledAreaPath={violatingSeaPath}
        tone="violating"
      />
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
        clipPath={`url(#${seaClipId})`}
        className="stroke-(--nurikabe-raked-rule)"
      />
      <path
        d={rulePath}
        strokeWidth={4}
        clipPath={`url(#${violationClipId})`}
        className="stroke-(--nurikabe-shu-rule)"
      />
      <path
        d={seaPath}
        fill="none"
        strokeWidth={7}
        className="stroke-(--nurikabe-shore)"
      />
      {closedIslands.map((island) => (
        <MossIsland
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
