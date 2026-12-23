import { useCallback, useEffect, useMemo, useState } from "react";
import {
  HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX,
  HowToPlayGoalFrame,
} from "@/components/HowToPlayGoalFrame";
import { SkyscrapersClearAnimation } from "@/games/skyscrapers/ui/board/clear/SkyscrapersClearAnimation";
import { SkyscrapersBoard } from "@/games/skyscrapers/ui/board/SkyscrapersBoard";
import { cityColorStyle } from "@/games/skyscrapers/ui/city-colors";
import {
  createGoalCityView,
  createGoalOperation,
  GOAL_BUILDING_COUNT,
  GOAL_CITY_SIZE,
  goalSteps,
} from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/figure-boards";
import { prefersReducedMotion } from "@/lib/motion";

type PlaybackPhase = "building" | "celebrating" | "settled";

const GOAL_START_HOLD_MS = 600;
const GOAL_BUILD_INTERVAL_MS = 240;
/** 見る数字を替えたことに目が追い付いてから、その数字の1棟目を建てる。 */
const GOAL_READ_INTERVAL_MS = 420;
const GOAL_CLEAR_DELAY_MS = 300;

/** 見せ直すボタンの段と、遊び方の層が盤面の下に置くボタンの段を、置き場所の高さから除く。 */
const goalBoardWidth = `min(100cqw, 24rem, var(--how-to-play-goal-board-max, 100cqw), 100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px))`;

function getStepDelayMs(builtCount: number): number {
  if (builtCount === 0) {
    return GOAL_START_HOLD_MS;
  }
  const next = goalSteps[builtCount];
  if (next === undefined) {
    return GOAL_CLEAR_DELAY_MS;
  }
  return next.startsReading ? GOAL_READ_INTERVAL_MS : GOAL_BUILD_INTERVAL_MS;
}

function ignoreOperation(): void {}

export function GoalPlayback() {
  const [phase, setPhase] = useState<PlaybackPhase>("building");
  const [builtCount, setBuiltCount] = useState(0);

  useEffect(() => {
    if (phase !== "building") {
      return;
    }
    if (prefersReducedMotion()) {
      const timer = window.setTimeout(() => {
        setBuiltCount(GOAL_BUILDING_COUNT);
        setPhase("settled");
      }, GOAL_START_HOLD_MS);
      return () => window.clearTimeout(timer);
    }
    const timer = window.setTimeout(() => {
      if (builtCount === GOAL_BUILDING_COUNT) {
        setPhase("celebrating");
      } else {
        setBuiltCount(builtCount + 1);
      }
    }, getStepDelayMs(builtCount));
    return () => window.clearTimeout(timer);
  }, [phase, builtCount]);

  const city = useMemo(
    () =>
      createGoalCityView(builtCount, phase === "building" && builtCount > 0),
    [phase, builtCount],
  );
  const operation = useMemo(
    () => (phase === "settled" ? null : createGoalOperation(builtCount)),
    [phase, builtCount],
  );
  const settle = useCallback(() => setPhase("settled"), []);

  function skipToGoal(): void {
    setBuiltCount(GOAL_BUILDING_COUNT);
    setPhase("settled");
  }

  function replay(): void {
    setBuiltCount(0);
    setPhase("building");
  }

  return (
    <HowToPlayGoalFrame
      board={
        <div
          role="img"
          aria-label="ゴールの盤面"
          className="aspect-square bg-(--city-mat) p-2"
          style={{ ...cityColorStyle, width: goalBoardWidth }}
        >
          <div aria-hidden="true" inert className="size-full">
            <SkyscrapersClearAnimation
              active={phase === "celebrating"}
              floorCount={GOAL_CITY_SIZE}
              onComplete={settle}
            >
              <SkyscrapersBoard
                city={city}
                selectedCellIndex={null}
                operation={operation}
                interactionDisabled
                completed={phase !== "building"}
                onSelectCell={ignoreOperation}
                onViewFrom={ignoreOperation}
              />
            </SkyscrapersClearAnimation>
          </div>
        </div>
      }
      skippable={phase !== "settled"}
      skipLabel="街ができた姿まで飛ばす"
      onSkip={skipToGoal}
      replayable={phase === "settled"}
      onReplay={replay}
    />
  );
}

export const _private = { getStepDelayMs };
