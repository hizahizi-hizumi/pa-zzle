import { useId } from "react";

import { Ridge } from "@/games/nurikabe/ui/board/NurikabeBoard/NurikabeGarden/TiledWall/Ridge";
import { createRoofPaths } from "@/games/nurikabe/ui/board/NurikabeBoard/NurikabeGarden/TiledWall/roof-paths";
import {
  createRegionOutline,
  WALL_CORNER_RADIUS,
} from "@/games/nurikabe/ui/board/NurikabeBoard/region-outline";

type TiledWallProps = {
  width: number;
  height: number;
  isWall: (cellIndex: number) => boolean;
  isViolating: (cellIndex: number) => boolean;
  rulePath: string;
};

export function TiledWall({
  width,
  height,
  isWall,
  isViolating,
  rulePath,
}: TiledWallProps) {
  const idPrefix = useId();
  const wallClipId = `${idPrefix}wall`;
  const violationClipId = `${idPrefix}violation`;

  function getOutline(includes: (cellIndex: number) => boolean): string {
    return createRegionOutline(width, height, includes, {
      radius: WALL_CORNER_RADIUS,
      flushToBoard: true,
    });
  }

  const wallPath = getOutline(isWall);
  const violatingPath = getOutline(
    (cellIndex) => isWall(cellIndex) && isViolating(cellIndex),
  );
  const { tilePath, ridgePath } = createRoofPaths(width, height, isWall);

  return (
    <>
      <clipPath id={wallClipId}>
        <path d={wallPath} />
      </clipPath>
      <clipPath id={violationClipId}>
        <path d={violatingPath} />
      </clipPath>
      <path d={wallPath} className="fill-(--nurikabe-wall)" />
      <path d={violatingPath} className="fill-(--nurikabe-shu-wall)" />
      <g clipPath={`url(#${wallClipId})`} fill="none">
        <path
          d={tilePath}
          strokeWidth={5}
          className="stroke-(--nurikabe-tile)"
        />
        <path
          d={tilePath}
          strokeWidth={5}
          clipPath={`url(#${violationClipId})`}
          className="stroke-(--nurikabe-shu-tile)"
        />
        <Ridge path={ridgePath} violating={false} />
        <g clipPath={`url(#${violationClipId})`}>
          <Ridge path={ridgePath} violating />
        </g>
        {/* 塀のマスも数えられるよう、升目は棟の上にも通す。 */}
        <path
          d={rulePath}
          strokeWidth={5}
          className="stroke-(--nurikabe-wall-rule)"
        />
        <path
          d={rulePath}
          strokeWidth={5}
          clipPath={`url(#${violationClipId})`}
          className="stroke-(--nurikabe-shu-wall-rule)"
        />
      </g>
      <path
        d={wallPath}
        fill="none"
        strokeWidth={7}
        className="stroke-(--nurikabe-wall-edge)"
      />
    </>
  );
}
