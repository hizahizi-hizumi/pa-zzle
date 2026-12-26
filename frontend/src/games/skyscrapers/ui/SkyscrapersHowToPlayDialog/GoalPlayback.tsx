import { useCallback, useEffect, useMemo, useState } from "react";
import {
  HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX,
  HowToPlayGoalFrame,
} from "@/components/HowToPlayGoalFrame";
import { getPlaySceneAttributes } from "@/components/play-scene";
import { SkyscrapersClearAnimation } from "@/games/skyscrapers/ui/board/clear/SkyscrapersClearAnimation";
import { SkyscrapersBoard } from "@/games/skyscrapers/ui/board/SkyscrapersBoard";
import {
  createGoalCityView,
  createGoalOperation,
  GOAL_CITY_SIZE,
  goalFrames,
  type SkyscrapersGoalFrame,
} from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog/figure-boards";
import { skyscrapersGroundDesign } from "@/games/skyscrapers/ui/skyscrapers-ground-design";
import { prefersReducedMotion } from "@/lib/motion";

type PlaybackPhase = "building" | "celebrating" | "settled";

/** そのコマを見せておく時間。 */
const goalFrameHoldMs = {
  start: 600,
  read: 480,
  build: 240,
  end: 300,
} as const satisfies Record<SkyscrapersGoalFrame["kind"], number>;

const lastFrameIndex = goalFrames.length - 1;

/** 見せ直すボタンの段と、遊び方の層が盤面の下に置くボタンの段を、置き場所の高さから除く。 */
const goalBoardWidth = `min(100cqw, 24rem, var(--how-to-play-goal-board-max, 100cqw), 100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px))`;

const scene = getPlaySceneAttributes(skyscrapersGroundDesign);

function ignoreOperation(): void {}

export function GoalPlayback() {
  const [phase, setPhase] = useState<PlaybackPhase>("building");
  const [frameIndex, setFrameIndex] = useState(0);
  const frame = goalFrames[frameIndex]!;

  useEffect(() => {
    if (phase !== "building") {
      return;
    }
    const timer = window.setTimeout(() => {
      if (prefersReducedMotion()) {
        setFrameIndex(lastFrameIndex);
        setPhase("settled");
      } else if (frameIndex === lastFrameIndex) {
        setPhase("celebrating");
      } else {
        setFrameIndex(frameIndex + 1);
      }
    }, goalFrameHoldMs[frame.kind]);
    return () => window.clearTimeout(timer);
  }, [phase, frameIndex, frame]);

  const city = useMemo(() => createGoalCityView(frame), [frame]);
  const operation = useMemo(
    () => (phase === "settled" ? null : createGoalOperation(frame)),
    [phase, frame],
  );
  const settle = useCallback(() => setPhase("settled"), []);

  function skipToGoal(): void {
    setFrameIndex(lastFrameIndex);
    setPhase("settled");
  }

  function replay(): void {
    setFrameIndex(0);
    setPhase("building");
  }

  return (
    <HowToPlayGoalFrame
      board={
        <div
          {...scene}
          role="img"
          aria-label="ゴールの盤面"
          className="aspect-square bg-play-ground p-2"
          style={{ ...scene.style, width: goalBoardWidth }}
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

export const _private = { goalFrameHoldMs };
