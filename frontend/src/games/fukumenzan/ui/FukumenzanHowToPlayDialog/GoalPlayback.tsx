import { type CSSProperties, useCallback, useEffect, useState } from "react";

import {
  HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX,
  HowToPlayGoalFrame,
} from "@/components/HowToPlayGoalFrame";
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
import { prefersReducedMotion } from "@/lib/motion";

const GOAL_START_HOLD_MS = 800;

const GOAL_STEP_INTERVAL_MS = 450;

const letters = listFukumenzanLetters(howToPlayProblem);
const columnCount = getFukumenzanColumnCount(howToPlayProblem);
const equationHeightInTiles =
  getFukumenzanRowCount(howToPlayProblem) * EXAMPLE_TILE_HEIGHT_RATIO;

function getStateAfter(stepCount: number): FukumenzanPuzzleState {
  return goalSteps
    .slice(0, stepCount)
    .reduce(
      (state, { letter, digit }) =>
        placeFukumenzanDigit(state, letters.indexOf(letter), digit),
      createExamplePuzzleState({ placed: {} }),
    );
}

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

export function GoalPlayback() {
  const [stepCount, setStepCount] = useState(0);
  const [celebrating, setCelebrating] = useState(false);
  const [settled, setSettled] = useState(false);
  const puzzleState = getStateAfter(stepCount);

  useEffect(() => {
    if (settled) {
      return;
    }
    const timers: number[] = [];
    if (prefersReducedMotion()) {
      timers.push(
        window.setTimeout(() => {
          setStepCount(goalSteps.length);
          setSettled(true);
        }, GOAL_START_HOLD_MS),
      );
    } else {
      for (let next = 1; next <= goalSteps.length; next += 1) {
        timers.push(
          window.setTimeout(
            () => setStepCount(next),
            GOAL_START_HOLD_MS + (next - 1) * GOAL_STEP_INTERVAL_MS,
          ),
        );
      }
      timers.push(
        window.setTimeout(
          () => setCelebrating(true),
          GOAL_START_HOLD_MS + goalSteps.length * GOAL_STEP_INTERVAL_MS,
        ),
      );
    }
    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer);
      }
    };
  }, [settled]);

  const finishCelebration = useCallback(() => {
    setCelebrating(false);
    setSettled(true);
  }, []);

  function skipToGoal() {
    setStepCount(goalSteps.length);
    setCelebrating(false);
    setSettled(true);
  }

  function replay() {
    setStepCount(0);
    setCelebrating(false);
    setSettled(false);
  }

  return (
    <div
      className="flex justify-center [--fukumenzan-goal-tile-max:4rem] lg:[--fukumenzan-goal-tile-max:3.75rem]"
      {...goalFigureAttributes}
    >
      <HowToPlayGoalFrame
        board={
          <GoalGround>
            <div role="img" aria-label="ゴールの式" inert style={equationStyle}>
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
                clearing={celebrating}
                interactionDisabled
                getLetterHandlers={getStaticLetterHandlers}
                onClearAnimationComplete={finishCelebration}
              />
            </div>
          </GoalGround>
        }
        skippable={!settled}
        skipLabel="札を入れ終えた姿まで飛ばす"
        onSkip={skipToGoal}
        replayable={settled}
        onReplay={replay}
      />
    </div>
  );
}

export const _private = {
  GOAL_START_HOLD_MS,
  GOAL_STEP_INTERVAL_MS,
};
