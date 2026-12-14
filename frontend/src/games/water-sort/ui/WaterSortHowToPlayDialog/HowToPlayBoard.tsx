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
        // 傾いた試験管と持ち上げた試験管を例の面の中に収める。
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
