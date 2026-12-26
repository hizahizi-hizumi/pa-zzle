import { useId } from "react";

import { PlayRecessFilter } from "@/components/PlayRecessFilter";
import {
  formatIceFloorMazePolygon,
  iceFloorMazeThinIceShardPolygons,
} from "@/games/ice-floor-maze/ui/board/cell-shapes";

export type IceFloorMazeCellClipIds = {
  thinIceShards: readonly string[];
  waterRecess: string;
};

export function useIceFloorMazeCellClipIds(): IceFloorMazeCellClipIds {
  // 同じ文書に盤面・遊び方の図の SVG が並ぶので、ID は描く場所ごとに分ける。
  const prefix = `ifm${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return {
    thinIceShards: iceFloorMazeThinIceShardPolygons.map(
      (_, index) => `${prefix}-shard-${index}`,
    ),
    waterRecess: `${prefix}-water-recess`,
  };
}

/** 影の深さを決める、スマホの画面での1pxにあたるマスの長さ。 */
const CELLS_PER_PIXEL = 1 / 40;

type IceFloorMazeCellClipPathsProps = {
  ids: IceFloorMazeCellClipIds;
};

export function IceFloorMazeCellClipPaths({
  ids,
}: IceFloorMazeCellClipPathsProps) {
  return (
    <defs>
      <PlayRecessFilter
        id={ids.waterRecess}
        depth="deep"
        unitsPerPixel={CELLS_PER_PIXEL}
        rim={false}
      />
      {iceFloorMazeThinIceShardPolygons.map((polygon, index) => (
        <clipPath
          key={ids.thinIceShards[index]}
          id={ids.thinIceShards[index]}
          // 切り出す形の大きさと独立に使うため、外接矩形を基準にする。
          clipPathUnits="objectBoundingBox"
        >
          <polygon points={formatIceFloorMazePolygon(polygon)} />
        </clipPath>
      ))}
    </defs>
  );
}
