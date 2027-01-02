import type { CSSProperties } from "react";

import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import { HowToPlayPressHint } from "@/components/HowToPlayPressHint";
import { getPlaySceneAttributes } from "@/components/play-scene";
import type { MatchstickRefusal } from "@/games/matchstick/play/use-matchstick-play";
import {
  getMatchstickPlaceKey,
  type MatchstickBoard as MatchstickBoardCells,
  type MatchstickPlace,
} from "@/games/matchstick/puzzle/board";
import type { MatchstickPuzzle } from "@/games/matchstick/puzzle/moves";
import { getBoardFrame } from "@/games/matchstick/ui/board/board-geometry";
import { MatchstickBoard } from "@/games/matchstick/ui/board/MatchstickBoard";
import type { MatchstickFigureState } from "@/games/matchstick/ui/MatchstickHowToPlayDialog/figure-boards";
import { matchstickGroundDesign } from "@/games/matchstick/ui/matchstick-ground-design";
import { cn } from "@/lib/utils";

type HowToPlayFigureSize = "example" | "goal";

type FigureInput = {
  onLiftStick: (stick: MatchstickPlace) => void;
  onReleaseStick: () => void;
  onMoveStick: (stick: MatchstickPlace, destination: MatchstickPlace) => void;
};

type HowToPlayFigureProps = {
  puzzle: MatchstickPuzzle;
  figure: MatchstickFigureState;
  size: HowToPlayFigureSize;
  hintPlace?: MatchstickPlace | null;
  refusal?: MatchstickRefusal | null;
  /** 渡さなければ、押せない図として描く。 */
  input?: FigureInput;
};

const GOAL_GROUND_PADDING_PX = 20;

const figureClassNames = {
  example:
    "[--matchstick-figure-digit:38px] lg:[--matchstick-figure-digit:56px]",
  goal: "box-content [--matchstick-figure-digit:72px]",
} as const satisfies Record<HowToPlayFigureSize, string>;

function getFigureStyle(
  size: HowToPlayFigureSize,
  board: MatchstickBoardCells,
): CSSProperties {
  const width = `${getBoardFrame(board).width} * var(--matchstick-figure-digit)`;
  return size === "goal"
    ? {
        width: `min(min(100cqw, var(--how-to-play-goal-board-max, 100cqw), 100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px)) - ${GOAL_GROUND_PADDING_PX * 2}px, ${width})`,
        padding: GOAL_GROUND_PADDING_PX,
      }
    : { width: `calc(${width})` };
}

const ignoredInput: FigureInput = {
  onLiftStick() {},
  onReleaseStick() {},
  onMoveStick() {},
};

export function HowToPlayFigure({
  puzzle,
  figure,
  size,
  hintPlace = null,
  refusal = null,
  input,
}: HowToPlayFigureProps) {
  const scene = getPlaySceneAttributes(matchstickGroundDesign);
  return (
    <div
      {...scene}
      inert={input === undefined}
      className={cn("shrink-0", figureClassNames[size])}
      style={{ ...scene.style, ...getFigureStyle(size, figure.board) }}
    >
      <MatchstickBoard
        puzzle={puzzle}
        board={figure.board}
        liftedStick={figure.liftedStick}
        refusal={refusal}
        interactionDisabled={input === undefined}
        // 手がかりの棒と持っている棒から引っ張れるよう、その周りだけで送りを止める。
        touchLockPlaces={[...new Set([hintPlace, figure.liftedStick])].filter(
          (place) => place !== null,
        )}
        placeOverlays={
          hintPlace === null
            ? undefined
            : new Map([
                [
                  getMatchstickPlaceKey(hintPlace),
                  <HowToPlayPressHint
                    key="hint"
                    frame="edge"
                    outline="square"
                    pointer="outside-corner"
                  />,
                ],
              ])
        }
        {...(input ?? ignoredInput)}
      />
    </div>
  );
}
