import type { CSSProperties, ReactNode } from "react";

import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import { getPlaySceneAttributes } from "@/components/play-scene";
import type { LightsOffOperation } from "@/games/lights-off/play/use-lights-off-play";
import { LightsOffBoard } from "@/games/lights-off/ui/board/LightsOffBoard";
import {
  getLightsOffFigureLights,
  type LightsOffFigureState,
} from "@/games/lights-off/ui/LightsOffHowToPlayDialog/figure-boards";
import { lightsOffGroundDesign } from "@/games/lights-off/ui/lights-off-ground-design";
import { cn } from "@/lib/utils";

type HowToPlayFigureProps = {
  figure: LightsOffFigureState;
  size: "example" | "goal";
  hintCellIndex?: number | null;
  operation?: LightsOffOperation | null;
  completed?: boolean;
  /** 渡さなければ、押せない図として描く。 */
  onPressCell?: (cellIndex: number) => void;
};

const GOAL_GROUND_PADDING_PX = 12;

const figureStyles = {
  example: { width: "min(100cqw, 11rem)" },
  goal: {
    width: `calc(min(100cqw, var(--how-to-play-goal-board-max, 100cqw), 100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px)) - ${GOAL_GROUND_PADDING_PX * 2}px)`,
    padding: GOAL_GROUND_PADDING_PX,
  },
} as const satisfies Record<HowToPlayFigureProps["size"], CSSProperties>;

function ignorePress() {}

export function HowToPlayFigure({
  figure,
  size,
  hintCellIndex = null,
  operation = null,
  completed = false,
  onPressCell,
}: HowToPlayFigureProps) {
  const scene = getPlaySceneAttributes(lightsOffGroundDesign);
  const overlays = new Map<number, ReactNode>(
    hintCellIndex === null
      ? []
      : [
          [
            hintCellIndex,
            <HowToPlayPressHint
              key="hint"
              frame="inside"
              outline="square"
              pointer="center"
            />,
          ],
        ],
  );
  return (
    <div
      {...scene}
      className={cn("shrink-0", size === "goal" && "box-content")}
      style={{ ...scene.style, ...figureStyles[size] }}
    >
      <div className="aspect-square w-full">
        <LightsOffBoard
          board={figure.board}
          lights={getLightsOffFigureLights(figure)}
          presses={figure.presses}
          interactionDisabled={onPressCell === undefined}
          operation={operation}
          completed={completed}
          cellOverlays={overlays}
          onPressCell={onPressCell ?? ignorePress}
        />
      </div>
    </div>
  );
}
