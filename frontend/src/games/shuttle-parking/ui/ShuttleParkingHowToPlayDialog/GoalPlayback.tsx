import { useCallback, useEffect, useState } from "react";
import { HowToPlayGoalFrame } from "@/components/HowToPlayGoalFrame";
import { createShuttleParkingExitTimeline } from "@/games/shuttle-parking/play/exit-timeline";
import type { ShuttleParkingOperation } from "@/games/shuttle-parking/play/use-shuttle-parking-play";
import {
  createShuttleParkingInitialState,
  exitShuttleParkingCar,
  type ShuttleParkingState,
} from "@/games/shuttle-parking/puzzle/rules";
import {
  SHUTTLE_PARKING_TUTORIAL_SOLUTION,
  shuttleParkingTutorialProblem,
} from "@/games/shuttle-parking/tutorial/tutorial";
import { ShuttleParkingScene } from "@/games/shuttle-parking/ui/board/ShuttleParkingScene";
import { prefersReducedMotion } from "@/lib/motion";

/** 始まりの盤面で、列と車の色を見比べられる長さにする。 */
const GOAL_START_HOLD_MS = 1500;

type GoalStep = {
  state: ShuttleParkingState;
  operation: Omit<
    Extract<ShuttleParkingOperation, { type: "exited" }>,
    "id" | "startedAt"
  > | null;
};

const goalSteps: readonly GoalStep[] = listGoalSteps();

function listGoalSteps(): GoalStep[] {
  let state = createShuttleParkingInitialState(shuttleParkingTutorialProblem);
  const steps: GoalStep[] = [{ state, operation: null }];
  for (const carId of SHUTTLE_PARKING_TUTORIAL_SOLUTION) {
    const exit = exitShuttleParkingCar(
      shuttleParkingTutorialProblem,
      state,
      carId,
    );
    if (exit.outcome !== "exited") {
      throw new Error(`Goal car ${carId} must exit`);
    }
    steps.push({
      state: exit.state,
      operation: {
        type: "exited",
        carId,
        side: exit.side,
        timeline: createShuttleParkingExitTimeline(state, carId, exit.events),
      },
    });
    state = exit.state;
  }
  return steps;
}

const lastStep = goalSteps.length - 1;

/** 前の車の乗車と出発を見せ終えてから、次の車を出す。 */
function getStepDelayMs(step: number): number {
  const operation = goalSteps[step]?.operation;
  return (operation?.timeline.durationMs ?? 0) + 300;
}

export function GoalPlayback() {
  const [playCount, setPlayCount] = useState(0);
  const [step, setStep] = useState(0);
  const [stepStartedAt, setStepStartedAt] = useState(0);
  const [settled, setSettled] = useState(false);
  const [skipped, setSkipped] = useState(false);

  const skipToGoal = useCallback(() => {
    setStep(lastStep);
    setStepStartedAt(0);
    setSkipped(true);
    setSettled(true);
  }, []);
  const finishClearing = useCallback(() => setSettled(true), []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: 見せ直した回数は、刻み直す合図としてだけ使う
  useEffect(() => {
    if (settled) return;
    const timers: number[] = [];
    if (prefersReducedMotion()) {
      timers.push(window.setTimeout(skipToGoal, GOAL_START_HOLD_MS));
    } else {
      let atMs = GOAL_START_HOLD_MS;
      for (let next = 1; next <= lastStep; next += 1) {
        timers.push(
          window.setTimeout(() => {
            setStep(next);
            setStepStartedAt(Date.now());
          }, atMs),
        );
        atMs += getStepDelayMs(next);
      }
    }
    return () => {
      for (const timer of timers) window.clearTimeout(timer);
    };
  }, [playCount, settled, skipToGoal]);

  function replay() {
    setStep(0);
    setSkipped(false);
    setSettled(false);
    setPlayCount((count) => count + 1);
  }

  const shown = goalSteps[step] ?? goalSteps[0]!;
  return (
    <HowToPlayGoalFrame
      board={
        <div role="img" aria-label="ゴールの盤面" className="w-56">
          <ShuttleParkingScene
            problem={shuttleParkingTutorialProblem}
            state={shown.state}
            operation={
              shown.operation === null || stepStartedAt === 0
                ? null
                : {
                    ...shown.operation,
                    id: playCount * goalSteps.length + step,
                    startedAt: stepStartedAt,
                  }
            }
            interactionDisabled
            onExitCar={() => {}}
            clearing={!skipped && !settled && step === lastStep}
            cleared={settled}
            onClearAnimationComplete={finishClearing}
            layout="figure"
          />
        </div>
      }
      skippable={!settled}
      skipLabel="全員を送り出した姿まで飛ばす"
      onSkip={skipToGoal}
      replayable={settled}
      onReplay={replay}
    />
  );
}

export const _private = { goalSteps };
