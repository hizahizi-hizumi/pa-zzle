import {
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { HowToPlayGoalFrame } from "@/components/HowToPlayGoalFrame";
import { animateClearChange } from "@/games/play-motion";
import { playAnimations, prefersReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

type HowToPlayGoalCrossFadeProps = {
  /** 始まりの盤面。`goal` と同じ大きさの、動かない絵にする。 */
  start: ReactNode;
  /** 完成の演出を見終えた姿の盤面。 */
  goal: ReactNode;
  skipLabel: string;
};

type GoalCrossFadePhase = "start" | "changing" | "goal";

/** 始まりの盤面を見せておく間。最初から何があるかを読み取れる長さにする。 */
const GOAL_START_HOLD_MS = 900;

/** 遊び方のゴールを、始まりの盤面から完成した盤面へ、盤全体を1回だけ同時に替えて見せる。 */
export function HowToPlayGoalCrossFade({
  start,
  goal,
  skipLabel,
}: HowToPlayGoalCrossFadeProps) {
  const [phase, setPhase] = useState<GoalCrossFadePhase>("start");
  const startRef = useRef<HTMLDivElement>(null);
  const goalRef = useRef<HTMLDivElement>(null);
  const showGoal = useCallback(() => setPhase("goal"), []);

  useEffect(() => {
    if (phase !== "start") {
      return;
    }
    const timer = window.setTimeout(
      () => setPhase(prefersReducedMotion() ? "goal" : "changing"),
      GOAL_START_HOLD_MS,
    );
    return () => window.clearTimeout(timer);
  }, [phase]);

  // 完成した盤面を1コマ先に見せないよう、描かれる前に動かし始める。
  useLayoutEffect(() => {
    if (phase !== "changing") {
      return;
    }
    return playAnimations({
      animate: () => [
        ...animateClearChange(startRef.current, { opacity: 1 }, { opacity: 0 }),
        ...animateClearChange(goalRef.current, { opacity: 0 }, { opacity: 1 }),
      ],
      completion: { type: "after-animations", holdMs: 0 },
      reducedMotionHoldMs: 0,
      unanimatedHoldMs: 0,
      onFinished: showGoal,
    });
  }, [phase, showGoal]);

  return (
    <HowToPlayGoalFrame
      board={
        // 薄くした2つの盤面を重ねるだけでは、両方に同じく描くところも後ろが透ける。
        // 濃さを足し合わせて重ね、その重なりを周りから切り離して、同じところは同じ濃さのまま保つ。
        <div className="isolate grid *:[grid-area:1/1]">
          {phase !== "goal" && (
            <div key="start" ref={startRef}>
              {start}
            </div>
          )}
          {phase !== "start" && (
            <div
              key="goal"
              ref={goalRef}
              aria-hidden={phase === "changing" || undefined}
              className={cn(phase === "changing" && "mix-blend-plus-lighter")}
            >
              {goal}
            </div>
          )}
        </div>
      }
      skippable={phase !== "goal"}
      skipLabel={skipLabel}
      onSkip={showGoal}
      replayable={phase === "goal"}
      onReplay={() => setPhase("start")}
    />
  );
}

export const _private = { GOAL_START_HOLD_MS };
