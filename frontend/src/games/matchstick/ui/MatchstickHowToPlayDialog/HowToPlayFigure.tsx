import type { CSSProperties } from "react";

import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import {
  HowToPlayPressHint,
  type HowToPlayPressHintCorner,
} from "@/components/HowToPlayPressHint";
import { getPlaySceneAttributes } from "@/components/play-scene";
import type { MatchstickRefusal } from "@/games/matchstick/play/use-matchstick-play";
import {
  getMatchstickPlaceKey,
  type MatchstickBoard as MatchstickBoardCells,
  type MatchstickPlace,
  matchstickDigitSlots,
  matchstickOperatorSlots,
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

/** 手がかりの指が、隣の棒の頭にも、「−」に縦の棒を足す場所の下にある「−」にも重ならない角。 */
function getHintCorner(
  board: MatchstickBoardCells,
  { cellIndex, slot }: MatchstickPlace,
): HowToPlayPressHintCorner {
  if (board[cellIndex]?.kind === "operator") {
    return matchstickOperatorSlots[slot] === "vertical"
      ? "top-left"
      : "bottom-left";
  }
  switch (matchstickDigitSlots[slot]) {
    case "top":
      return "top-left";
    case "upper-right":
    case "lower-right":
      return "bottom-right";
    default:
      return "bottom-left";
  }
}

function listDistinctPlaces(
  places: readonly (MatchstickPlace | null)[],
): MatchstickPlace[] {
  return [
    ...new Map(
      places
        .filter((place) => place !== null)
        .map((place) => [getMatchstickPlaceKey(place), place]),
    ).values(),
  ];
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
        // 操作できない盤は持った棒を見せないので、再生で棒を持っている間だけは、inert で押しを止めた操作できる盤として描く。
        interactionDisabled={input === undefined && figure.liftedStick === null}
        // 手がかりの棒と持っている棒から引っ張れるよう、その周りだけで送りを止める。
        touchLockPlaces={listDistinctPlaces([hintPlace, figure.liftedStick])}
        placeOverlays={
          hintPlace === null
            ? undefined
            : new Map([
                [
                  getMatchstickPlaceKey(hintPlace),
                  <HowToPlayPressHint
                    key="hint"
                    frame="outside"
                    outline="square"
                    pointer="outside-corner"
                    corner={getHintCorner(figure.board, hintPlace)}
                  />,
                ],
              ])
        }
        {...(input ?? ignoredInput)}
      />
    </div>
  );
}
