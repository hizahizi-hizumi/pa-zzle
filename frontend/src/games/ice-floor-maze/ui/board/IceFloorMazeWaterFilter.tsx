import { useId } from "react";

import { PlayRecessFilter } from "@/components/PlayRecessFilter";

export function useIceFloorMazeWaterFilterId(): string {
  // 同じ文書に盤面・遊び方の図の SVG が並ぶので、ID は描く場所ごとに分ける。
  return `ifm${useId().replace(/[^a-zA-Z0-9]/g, "")}-water-recess`;
}

/** 影の深さを決める、スマホの画面での1pxにあたるマスの長さ。 */
const CELLS_PER_PIXEL = 1 / 40;

type IceFloorMazeWaterFilterProps = {
  id: string;
};

export function IceFloorMazeWaterFilter({ id }: IceFloorMazeWaterFilterProps) {
  return (
    <defs>
      <PlayRecessFilter id={id} depth="deep" unitsPerPixel={CELLS_PER_PIXEL} />
    </defs>
  );
}
