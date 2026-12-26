import { getPlaySceneAttributes } from "@/components/play-scene";
import { isCompleteWaterSortBottle } from "@/games/water-sort/puzzle/state";
import { HELD_TUBE_LIFT_PX } from "@/games/water-sort/ui/board/held-tube";
import { RackRail } from "@/games/water-sort/ui/board/RackRail";
import { TestTube } from "@/games/water-sort/ui/board/test-tube/TestTube";
import {
  getTubeGeometry,
  STANDARD_TUBE_ASPECT_RATIO,
} from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";
import {
  getBottleRowColumns,
  getBottleRowGap,
  getBottleRowWidth,
} from "@/games/water-sort/ui/WaterSortHowToPlayDialog/bottle-size";
import { FigureGround } from "@/games/water-sort/ui/WaterSortHowToPlayDialog/FigureGround";
import type { WaterSortHowToPlayFrame } from "@/games/water-sort/ui/WaterSortHowToPlayDialog/figure-boards";
import { waterSortGroundDesign } from "@/games/water-sort/ui/water-sort-ground-design";

const playScene = getPlaySceneAttributes(waterSortGroundDesign);

type HowToPlayFigureProps = {
  frame: WaterSortHowToPlayFrame;
};

export function HowToPlayFigure({ frame }: HowToPlayFigureProps) {
  const { bottles, selectedBottleIndex } = frame;
  return (
    <span
      {...playScene}
      aria-hidden="true"
      className="relative grid shrink-0 items-end"
      style={{
        ...playScene.style,
        width: getBottleRowWidth(bottles.length),
        gridTemplateColumns: getBottleRowColumns(bottles.length),
        columnGap: getBottleRowGap(bottles.length),
      }}
    >
      <FigureGround />
      <span
        className="absolute inset-y-0"
        style={{ insetInline: `calc(${getBottleRowGap(bottles.length)} / -2)` }}
      >
        <RackRail layer="back" />
      </span>
      {bottles.map((contents, bottleIndex) => {
        const held = bottleIndex === selectedBottleIndex;
        return (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: 試験管の並び順で決まる
            key={bottleIndex}
            className="relative"
            style={{
              aspectRatio: STANDARD_TUBE_ASPECT_RATIO,
              // 持ち上げる分を箱の高さに含めず、共通のコマと矢印を試験管の高さの中央に揃える。
              translate: held ? `0 ${-HELD_TUBE_LIFT_PX}px` : undefined,
            }}
          >
            <TestTube
              contents={contents}
              geometry={getTubeGeometry()}
              held={held}
              stopper={isCompleteWaterSortBottle(contents) ? "seated" : "none"}
            />
            {!held && <RackRail layer="front" />}
          </span>
        );
      })}
    </span>
  );
}
