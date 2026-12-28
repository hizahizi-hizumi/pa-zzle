import type { CSSProperties, ReactNode } from "react";

import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import { getPlaySceneAttributes } from "@/components/play-scene";
import type { LightsOffOperation } from "@/games/lights-off/play/use-lights-off-play";
import type { LightsOffCellFlags } from "@/games/lights-off/puzzle/board";
import { LightsOffBoard } from "@/games/lights-off/ui/board/LightsOffBoard";
import {
  getLightsOffFigureLights,
  type LightsOffFigureState,
} from "@/games/lights-off/ui/LightsOffHowToPlayDialog/figure-boards";
import { lightsOffGroundDesign } from "@/games/lights-off/ui/lights-off-ground-design";
import { cn } from "@/lib/utils";

type HowToPlayFigureSize = "example" | "flow" | "goal";

type HowToPlayFigureProps = {
  figure: LightsOffFigureState;
  size: HowToPlayFigureSize;
  hintCellIndex?: number | null;
  outlinedCellIndex?: number | null;
  operation?: LightsOffOperation | null;
  completed?: boolean;
  /** 渡さなければ、押せない図として描く。 */
  onPressCell?: (cellIndex: number) => void;
};

const GOAL_GROUND_PADDING_PX = 12;

const figureClassNames = {
  // 狭い画面では3マスの盤面を2つ横に並べて面に収める。
  example: "[--lights-off-figure-cell:44px] lg:[--lights-off-figure-cell:64px]",
  // 2マスの盤面の3つの姿と2つの矢印を1行に収める。135px は、6マスを除いた、矢印とその間の幅。
  flow: "[--lights-off-figure-cell:min(40px,calc((100cqw-135px)/6))] lg:[--lights-off-figure-cell:min(56px,calc((100cqw-135px)/6))]",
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

function createOverlays(
  lights: LightsOffCellFlags,
  hintCellIndex: number | null,
  outlinedCellIndex: number | null,
): ReadonlyMap<number, ReactNode> {
  const overlays = new Map<number, ReactNode>();
  if (hintCellIndex !== null) {
    overlays.set(
      hintCellIndex,
      <HowToPlayPressHint
        frame="inside"
        outline="square"
        // 印のあるマスでも印を隠さないよう、指は角に置く。
        pointer="inside-corner"
      />,
    );
  }
  if (outlinedCellIndex !== null) {
    overlays.set(
      outlinedCellIndex,
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-[round(8%,1px)] border-2",
          lights[outlinedCellIndex] ? "border-play-line" : "border-play-touch",
        )}
      />,
    );
  }
  return overlays;
}

export function HowToPlayFigure({
  figure,
  size,
  hintCellIndex = null,
  outlinedCellIndex = null,
  operation = null,
  completed = false,
  onPressCell,
}: HowToPlayFigureProps) {
  const lights = getLightsOffFigureLights(figure);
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
          lights={lights}
          presses={figure.presses}
          interactionDisabled={onPressCell === undefined}
          operation={operation}
          completed={completed}
          cellOverlays={createOverlays(
            lights,
            hintCellIndex,
            outlinedCellIndex,
          )}
          onPressCell={onPressCell ?? ignorePress}
        />
      </div>
    </div>
  );
}
