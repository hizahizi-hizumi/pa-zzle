import type { CSSProperties } from "react";

import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import { getPlaySceneAttributes } from "@/components/play-scene";
import type { LightsOffOperation } from "@/games/lights-off/play/use-lights-off-play";
import { LightsOffBoard } from "@/games/lights-off/ui/board/LightsOffBoard";
import type { LightsOffFigureState } from "@/games/lights-off/ui/LightsOffHowToPlayDialog/figure-boards";
import { lightsOffGroundDesign } from "@/games/lights-off/ui/lights-off-ground-design";
import { cn } from "@/lib/utils";

type HowToPlayFigureSize = "example" | "goal";

type HowToPlayFigureProps = {
  figure: LightsOffFigureState;
  size: HowToPlayFigureSize;
  hintCellIndex?: number | null;
  operation?: LightsOffOperation | null;
  /** 渡さなければ、押せない図として描く。 */
  onPressCell?: (cellIndex: number) => void;
};

const GOAL_GROUND_PADDING_PX = 12;

const figureClassNames = {
  // 狭い画面では3マスの盤面を2つ横に並べて面に収める。
  example: "[--lights-off-figure-cell:44px] lg:[--lights-off-figure-cell:64px]",
  // 広い画面では、マスを例のマスと同じ物に見える大きさまでにとどめる。
  goal: "box-content lg:[--lights-off-goal-cell-max:80px]",
} as const satisfies Record<HowToPlayFigureSize, string>;

function getFigureStyle(
  size: HowToPlayFigureSize,
  boardSize: number,
): CSSProperties {
  return size === "goal"
    ? {
        width: `min(min(100cqw, var(--how-to-play-goal-board-max, 100cqw), 100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px)) - ${GOAL_GROUND_PADDING_PX * 2}px, ${boardSize} * var(--lights-off-goal-cell-max, 100cqw))`,
        padding: GOAL_GROUND_PADDING_PX,
      }
    : { width: `calc(${boardSize} * var(--lights-off-figure-cell))` };
}

function ignorePress() {}

export function HowToPlayFigure({
  figure,
  size,
  hintCellIndex = null,
  operation = null,
  onPressCell,
}: HowToPlayFigureProps) {
  const scene = getPlaySceneAttributes(lightsOffGroundDesign);
  return (
    <div
      {...scene}
      className={cn("shrink-0", figureClassNames[size])}
      style={{ ...scene.style, ...getFigureStyle(size, figure.board.size) }}
    >
      <div className="aspect-square w-full">
        <LightsOffBoard
          board={figure.board}
          lights={figure.lights}
          interactionDisabled={onPressCell === undefined}
          operation={operation}
          completed={size === "goal" && !figure.lights.includes(true)}
          cellOverlays={
            hintCellIndex === null
              ? undefined
              : new Map([
                  [
                    hintCellIndex,
                    <HowToPlayPressHint
                      key="hint"
                      frame="inside"
                      outline="square"
                      pointer="inside-corner"
                    />,
                  ],
                ])
          }
          onPressCell={onPressCell ?? ignorePress}
        />
      </div>
    </div>
  );
}
