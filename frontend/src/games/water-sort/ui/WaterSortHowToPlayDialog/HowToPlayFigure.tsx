import { isCompleteWaterSortBottle } from "@/games/water-sort/puzzle/state";
import {
  getHeldTubeTiltStyle,
  HELD_TUBE_LIFT_PX,
} from "@/games/water-sort/ui/board/held-tube";
import { TestTube } from "@/games/water-sort/ui/board/test-tube/TestTube";
import { WATER_SORT_BOTTLE_ASPECT_RATIO } from "@/games/water-sort/ui/board/WaterSortBoard";
import {
  getBottleRowGap,
  getBottleRowWidth,
} from "@/games/water-sort/ui/WaterSortHowToPlayDialog/bottle-size";
import { FigureGround } from "@/games/water-sort/ui/WaterSortHowToPlayDialog/FigureGround";
import type { WaterSortHowToPlayFrame } from "@/games/water-sort/ui/WaterSortHowToPlayDialog/figure-boards";

type HowToPlayFigureProps = {
  frame: WaterSortHowToPlayFrame;
};

/**
 * 押せない図。本番と同じ試験管を1段に並べ、試験管の幅は置き場所が `--water-sort-figure-bottle` で決める。試験管の間は遊び方の盤面と同じにする。
 * 注ぐ元は、本番の持った姿と同じく持ち上げて傾けて示す。持ち上げる分は図の上へはみ出させ、図の箱を試験管の高さにそろえて、
 * 並べたコマや矢印を、試験管の高さの中央にそろえられるようにする。
 * 押せない図なので、押す所の手がかり（破線の枠と指）は付けない。
 */
export function HowToPlayFigure({ frame }: HowToPlayFigureProps) {
  const { bottles, selectedBottleIndex } = frame;
  return (
    <span
      aria-hidden="true"
      className="relative grid shrink-0 items-end"
      style={{
        width: getBottleRowWidth(bottles.length),
        gridTemplateColumns: `repeat(${bottles.length}, minmax(0, 1fr))`,
        columnGap: getBottleRowGap(bottles.length),
      }}
    >
      <FigureGround />
      {bottles.map((contents, bottleIndex) => {
        const held = bottleIndex === selectedBottleIndex;
        return (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: 試験管の並び順で決まる
            key={bottleIndex}
            className="relative"
            style={{
              aspectRatio: WATER_SORT_BOTTLE_ASPECT_RATIO,
              translate: held ? `0 ${-HELD_TUBE_LIFT_PX}px` : undefined,
            }}
          >
            <span
              className="absolute inset-0"
              style={getHeldTubeTiltStyle(held)}
            >
              <TestTube
                contents={contents}
                heldBy={held ? "right" : undefined}
                stoppered={isCompleteWaterSortBottle(contents)}
              />
            </span>
          </span>
        );
      })}
    </span>
  );
}
