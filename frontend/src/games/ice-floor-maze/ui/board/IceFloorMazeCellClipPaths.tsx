import { useId } from "react";

import {
  formatIceFloorMazePolygon,
  iceFloorMazeThinIceShardPolygons,
} from "@/games/ice-floor-maze/ui/board/cell-shapes";

export type IceFloorMazeCellClipIds = {
  thinIceShards: readonly string[];
};

export function useIceFloorMazeCellClipIds(): IceFloorMazeCellClipIds {
  const prefix = `ifm${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return {
    thinIceShards: iceFloorMazeThinIceShardPolygons.map(
      (_, index) => `${prefix}-shard-${index}`,
    ),
  };
}

type IceFloorMazeCellClipPathsProps = {
  ids: IceFloorMazeCellClipIds;
};

export function IceFloorMazeCellClipPaths({
  ids,
}: IceFloorMazeCellClipPathsProps) {
  return (
    <defs>
      {iceFloorMazeThinIceShardPolygons.map((polygon, index) => (
        <clipPath
          key={ids.thinIceShards[index]}
          id={ids.thinIceShards[index]}
          clipPathUnits="objectBoundingBox"
        >
          <polygon points={formatIceFloorMazePolygon(polygon)} />
        </clipPath>
      ))}
    </defs>
  );
}
