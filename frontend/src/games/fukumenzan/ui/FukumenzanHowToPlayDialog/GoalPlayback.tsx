import type { CSSProperties } from "react";
import { BoardClearAnimation } from "@/components/BoardClearAnimation";
import { HowToPlayGoalCrossFade } from "@/components/HowToPlayGoalCrossFade";
import { HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX } from "@/components/HowToPlayGoalFrame";
import { getPlaySceneAttributes } from "@/components/play-scene";
import { listFukumenzanLetters } from "@/games/fukumenzan/puzzle/equation";
import {
  listFukumenzanLeadingZeroLetters,
  listFukumenzanMiscalculatedColumns,
} from "@/games/fukumenzan/puzzle/rules";
import type { FukumenzanPuzzleState } from "@/games/fukumenzan/puzzle/state";
import { placeFukumenzanDigit } from "@/games/fukumenzan/puzzle/transitions";
import {
  getFukumenzanColumnCount,
  getFukumenzanRowCount,
} from "@/games/fukumenzan/ui/board/equation-grid";
import { FukumenzanEquationBoard } from "@/games/fukumenzan/ui/board/FukumenzanEquationBoard";
import { createExamplePuzzleState } from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/example-board";
import {
  goalSteps,
  howToPlayProblem,
} from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/example-definitions";
import {
  EXAMPLE_TILE_HEIGHT_RATIO,
  GOAL_GROUND_PADDING_PX,
} from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/figure-size";
import { GoalGround } from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/GoalGround";
import { getStaticLetterHandlers } from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog/static-input";
import { fukumenzanGroundDesign } from "@/games/fukumenzan/ui/fukumenzan-ground-design";

const letters = listFukumenzanLetters(howToPlayProblem);
const columnCount = getFukumenzanColumnCount(howToPlayProblem);
const equationHeightInTiles =
  getFukumenzanRowCount(howToPlayProblem) * EXAMPLE_TILE_HEIGHT_RATIO;

const startState = createExamplePuzzleState({ placed: {} });
const goalState = goalSteps.reduce(
  (state, { letter, digit }) =>
    placeFukumenzanDigit(state, letters.indexOf(letter), digit),
  startState,
);

function ignoreCompletion() {}

const scene = getPlaySceneAttributes(fukumenzanGroundDesign);

const goalFigureAttributes = {
  ...scene,
  style: {
    ...scene.style,
    "--fukumenzan-goal-tile": `min((min(100cqw, var(--how-to-play-goal-board-max, 100cqw)) - ${GOAL_GROUND_PADDING_PX}px) / ${columnCount}, (100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX + GOAL_GROUND_PADDING_PX}px - var(--how-to-play-goal-below, 0px)) / ${equationHeightInTiles}, var(--fukumenzan-goal-tile-max))`,
  } as CSSProperties,
};

const equationStyle = {
  width: `calc(var(--fukumenzan-goal-tile) * ${columnCount})`,
  height: `calc(var(--fukumenzan-goal-tile) * ${equationHeightInTiles})`,
} satisfies CSSProperties;

function renderBoard(puzzleState: FukumenzanPuzzleState, cleared: boolean) {
  return (
    <GoalGround>
      <div role="img" aria-label="ゴールの式" inert style={equationStyle}>
        <BoardClearAnimation
          active={false}
          cleared={cleared}
          onComplete={ignoreCompletion}
        >
          <FukumenzanEquationBoard
            problem={howToPlayProblem}
            letters={letters}
            puzzleState={puzzleState}
            leadingZeroLetters={listFukumenzanLeadingZeroLetters(
              howToPlayProblem,
              puzzleState,
            )}
            miscalculatedColumns={listFukumenzanMiscalculatedColumns(
              howToPlayProblem,
              puzzleState,
            )}
            selection={null}
            drag={null}
            interactionDisabled
            getLetterHandlers={getStaticLetterHandlers}
          />
        </BoardClearAnimation>
      </div>
    </GoalGround>
  );
}

export function GoalPlayback() {
  return (
    <div
      className="flex justify-center [--fukumenzan-goal-tile-max:4rem] lg:[--fukumenzan-goal-tile-max:3.75rem]"
      {...goalFigureAttributes}
    >
      <HowToPlayGoalCrossFade
        start={renderBoard(startState, false)}
        goal={renderBoard(goalState, true)}
        skipLabel="札を入れ終えた姿まで飛ばす"
      />
    </div>
  );
}
