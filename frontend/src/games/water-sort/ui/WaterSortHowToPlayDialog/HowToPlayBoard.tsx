import type { CSSProperties, Ref } from "react";

import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import { getPlaySceneAttributes } from "@/components/play-scene";
import type { WaterSortOperation } from "@/games/water-sort/play/use-water-sort-play";
import type { WaterSortState } from "@/games/water-sort/puzzle/state";
import { STANDARD_TUBE_ASPECT_RATIO } from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";
import {
  WATER_SORT_HOW_TO_PLAY_GAP_PROPERTY,
  WaterSortBoard,
} from "@/games/water-sort/ui/board/WaterSortBoard";
import {
  getBottleRowColumns,
  getBottleRowGap,
  getBottleRowWidth,
} from "@/games/water-sort/ui/WaterSortHowToPlayDialog/bottle-size";
import { FigureGround } from "@/games/water-sort/ui/WaterSortHowToPlayDialog/FigureGround";
import { waterSortGroundDesign } from "@/games/water-sort/ui/water-sort-ground-design";
import { cn } from "@/lib/utils";

const playScene = getPlaySceneAttributes(waterSortGroundDesign);

type HowToPlayBoardProps = {
  bottles: WaterSortState;
  size: "example" | "goal";
  sourceBottleIndex: number | null;
  operation: WaterSortOperation | null;
  onSelectBottle?: (bottleIndex: number) => void;
  hintedBottleIndex?: number | null;
  onClearAnimationComplete?: () => void;
  ref?: Ref<HTMLDivElement>;
};

/** 注ぐときに口より上へ出る試験管を収める、上の余白。試験管の幅を 1 とする。 */
export const HOW_TO_PLAY_POUR_ROOM_RATIO = 1.7;

function ignoreBottleSelection() {}

export function HowToPlayBoard({
  bottles,
  size,
  sourceBottleIndex,
  operation,
  onSelectBottle,
  hintedBottleIndex = null,
  onClearAnimationComplete,
  ref,
}: HowToPlayBoardProps) {
  const gap = getBottleRowGap(bottles.length);
  const columns: CSSProperties = {
    gridTemplateColumns: getBottleRowColumns(bottles.length),
    columnGap: gap,
  };
  return (
    <div
      ref={ref}
      {...playScene}
      className={cn(
        "relative box-content shrink-0",
        size === "goal" && "pt-(--pour-room)",
        // 傾いた試験管と持ち上げた試験管を例の面の中に収める。
        size === "example" &&
          "pt-[calc(var(--pour-room)+8px-var(--how-to-play-panel-padding-block,0px))]",
      )}
      style={
        {
          ...playScene.style,
          width: getBottleRowWidth(bottles.length),
          [WATER_SORT_HOW_TO_PLAY_GAP_PROPERTY]: gap,
          "--pour-room": `calc(var(--water-sort-figure-bottle) * ${HOW_TO_PLAY_POUR_ROOM_RATIO})`,
        } as CSSProperties
      }
    >
      <FigureGround />
      <WaterSortBoard
        state={bottles}
        sourceBottleIndex={sourceBottleIndex}
        operation={operation}
        onSelectBottle={onSelectBottle ?? ignoreBottleSelection}
        interactionDisabled={onSelectBottle === undefined}
        onClearAnimationComplete={onClearAnimationComplete}
        layout="single-row"
        spacing="howToPlay"
        // ゴールの盤面は専用のスキップを持つ。
        clearFinaleSkippableByTouch={false}
      />
      {hintedBottleIndex === null ? null : (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 grid"
          style={columns}
        >
          <span
            data-hinted-bottle={hintedBottleIndex}
            className="relative"
            style={{
              gridColumn: hintedBottleIndex + 1,
              aspectRatio: STANDARD_TUBE_ASPECT_RATIO,
            }}
          >
            <HowToPlayPressHint
              frame="outside"
              outline="round-bottom"
              pointer="outside-corner"
            />
          </span>
        </span>
      )}
    </div>
  );
}
