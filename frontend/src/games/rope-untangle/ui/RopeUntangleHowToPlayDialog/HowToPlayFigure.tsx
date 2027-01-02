import type { CSSProperties } from "react";

import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import { getPlaySceneAttributes } from "@/components/play-scene";
import type { RopeUntangleBlockNotice } from "@/games/rope-untangle/play/use-rope-untangle-play";
import {
  ROPE_UNTANGLE_BOARD_HEIGHT,
  ROPE_UNTANGLE_BOARD_WIDTH,
} from "@/games/rope-untangle/puzzle/board-geometry";
import type { RopeUntangleArrangement } from "@/games/rope-untangle/puzzle/board-notation";
import { RopeUntangleBoard } from "@/games/rope-untangle/ui/board/RopeUntangleBoard";
import { ropeUntangleGroundDesign } from "@/games/rope-untangle/ui/rope-untangle-ground-design";

type HowToPlayFigureSize = "example" | "goal";

type HowToPlayFigureInput = {
  selectedHole: number | null;
  blockNotice: RopeUntangleBlockNotice | null;
  onPressHole: (hole: number) => void;
  onDropEnd: (fromHole: number, toHole: number | null) => void;
  onReleaseSelection: () => void;
};

type HowToPlayFigureProps = {
  figure: RopeUntangleArrangement;
  size: HowToPlayFigureSize;
  hintHole?: number | null;
  /** 渡さなければ、触れない図として描く。 */
  input?: HowToPlayFigureInput;
  clearing?: boolean;
  onClearAnimationComplete?: () => void;
};

const GOAL_GROUND_PADDING_PX = 12;

const boardRatio = ROPE_UNTANGLE_BOARD_WIDTH / ROPE_UNTANGLE_BOARD_HEIGHT;

const figureStyles = {
  example: { width: "min(100cqw, 240px)" },
  goal: {
    boxSizing: "content-box",
    width: `min(min(100cqw, var(--how-to-play-goal-board-max, 100cqw)) - ${GOAL_GROUND_PADDING_PX * 2}px, (100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px) - ${GOAL_GROUND_PADDING_PX * 2}px) * ${boardRatio}, 24rem)`,
    padding: GOAL_GROUND_PADDING_PX,
  },
} as const satisfies Record<HowToPlayFigureSize, CSSProperties>;

const inactiveInput: HowToPlayFigureInput = {
  selectedHole: null,
  blockNotice: null,
  onPressHole() {},
  onDropEnd() {},
  onReleaseSelection() {},
};

export function HowToPlayFigure({
  figure: { board, ropes },
  size,
  hintHole = null,
  input,
  clearing,
  onClearAnimationComplete,
}: HowToPlayFigureProps) {
  const scene = getPlaySceneAttributes(ropeUntangleGroundDesign);
  return (
    <div
      {...scene}
      className="shrink-0"
      style={{ ...scene.style, ...figureStyles[size] }}
    >
      <div style={{ aspectRatio: boardRatio }}>
        <RopeUntangleBoard
          {...(input ?? inactiveInput)}
          board={board}
          ropes={ropes}
          interactionDisabled={input === undefined}
          clearing={clearing}
          onClearAnimationComplete={onClearAnimationComplete}
          holeOverlays={
            hintHole === null
              ? undefined
              : new Map([
                  [
                    hintHole,
                    <HowToPlayPressHint
                      key="hint"
                      frame="edge"
                      outline="round"
                      pointer="outside-corner"
                    />,
                  ],
                ])
          }
        />
      </div>
    </div>
  );
}
