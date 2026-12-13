import type { CSSProperties, Ref } from "react";

import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import type { WaterSortOperation } from "@/games/water-sort/play/use-water-sort-play";
import type { WaterSortState } from "@/games/water-sort/puzzle/state";
import {
  WATER_SORT_BOTTLE_ASPECT_RATIO,
  WATER_SORT_HOW_TO_PLAY_GAP_PROPERTY,
  WaterSortBoard,
} from "@/games/water-sort/ui/board/WaterSortBoard";
import {
  getBottleRowGap,
  getBottleRowWidth,
} from "@/games/water-sort/ui/WaterSortHowToPlayDialog/bottle-size";
import { FigureGround } from "@/games/water-sort/ui/WaterSortHowToPlayDialog/FigureGround";
import { cn } from "@/lib/utils";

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
    gridTemplateColumns: `repeat(${bottles.length}, minmax(0, 1fr))`,
    columnGap: gap,
  };
  return (
    <div
      ref={ref}
      className={cn(
        "relative box-content shrink-0",
        size === "goal" && "pt-[calc(var(--water-sort-figure-bottle)*2)]",
        // 注ぐボトルは注ぎ先の口の上で傾き、傾いた角が口からボトルの幅の約2倍上まで届く。その高さに 8px を足した分を、面の上の余白と合わせて取り、
        // 動きを面の中に収める（選んだボトルの持ち上げもこの高さに収まる）。
        size === "example" &&
          "pt-[calc(var(--water-sort-figure-bottle)*2+8px-var(--how-to-play-panel-padding-block,0px))]",
      )}
      style={
        {
          width: getBottleRowWidth(bottles.length),
          [WATER_SORT_HOW_TO_PLAY_GAP_PROPERTY]: gap,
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
        stand="none"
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
              aspectRatio: WATER_SORT_BOTTLE_ASPECT_RATIO,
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
