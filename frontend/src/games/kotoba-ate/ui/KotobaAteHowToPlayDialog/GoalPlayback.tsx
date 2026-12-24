import { useCallback, useEffect, useState } from "react";
import { HowToPlayGoalFrame } from "@/components/HowToPlayGoalFrame";
import type { KotobaAteDraftInputState } from "@/games/kotoba-ate/play/draft-input";
import { listKotobaAteMarkedWords } from "@/games/kotoba-ate/puzzle/rules";
import { REVEAL_SETTLED_MS } from "@/games/kotoba-ate/ui/board/board-timing";
import { KotobaAteClearAnimation } from "@/games/kotoba-ate/ui/board/clear/KotobaAteClearAnimation";
import { KotobaAteBoard } from "@/games/kotoba-ate/ui/board/KotobaAteBoard";
import {
  createExampleState,
  pressExampleKey,
} from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/example-board";
import { goalFigure } from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/example-definitions";
import {
  goalFlapHeight,
  wholeBoardRows,
} from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/figure-size";
import type { KotobaAteKey } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard";
import type { GameProgress } from "@/games/play";
import { prefersReducedMotion } from "@/lib/motion";

const GOAL_START_HOLD_MS = 1_000;
const GOAL_KANA_INTERVAL_MS = 170;
const GOAL_SUBMIT_PAUSE_MS = 300;
// 付いた色を見てから、次の言葉に移る間。
const GOAL_READ_MARKS_MS = REVEAL_SETTLED_MS + 700;

type GoalStep = { key: KotobaAteKey; intervalMs: number };

const { problem, guesses, answerSpelling } = goalFigure;
const goalWords = new Set<string>(guesses);

const goalSteps: readonly GoalStep[] = guesses.flatMap((word, wordIndex) => [
  ...Array.from(word, (kana, kanaIndex) => ({
    key: { type: "kana", kana } as const,
    intervalMs:
      kanaIndex > 0
        ? GOAL_KANA_INTERVAL_MS
        : wordIndex === 0
          ? GOAL_START_HOLD_MS
          : GOAL_READ_MARKS_MS,
  })),
  { key: { type: "submit" } as const, intervalMs: GOAL_SUBMIT_PAUSE_MS },
]);

const initialGoalState = createExampleState(problem, {
  guesses: [],
  draft: "",
});

function getGoalState(stepCount: number): KotobaAteDraftInputState {
  return goalSteps
    .slice(0, stepCount)
    .reduce(
      (state, { key }, index) => pressExampleKey(state, key, goalWords, index),
      initialGoalState,
    );
}

const goalBoardFigure = { ...wholeBoardRows, flapHeight: goalFlapHeight };

export function GoalPlayback() {
  const [playCount, setPlayCount] = useState(0);
  const [jumpCount, setJumpCount] = useState(0);
  const [stepCount, setStepCount] = useState(0);
  const [progress, setProgress] = useState<GameProgress>("playing");
  const settled = progress === "result";
  const { puzzleState } = getGoalState(stepCount).session;

  // biome-ignore lint/correctness/useExhaustiveDependencies: 見せ直した回数は、刻み直す合図としてだけ使う
  useEffect(() => {
    if (settled) {
      return;
    }
    const timers: number[] = [];
    if (prefersReducedMotion()) {
      timers.push(window.setTimeout(skipToGoal, GOAL_START_HOLD_MS));
    } else {
      let elapsedMs = 0;
      for (const [index, { intervalMs }] of goalSteps.entries()) {
        elapsedMs += intervalMs;
        timers.push(
          window.setTimeout(() => {
            setStepCount(index + 1);
            if (index === goalSteps.length - 1) {
              setProgress("clearing");
            }
          }, elapsedMs),
        );
      }
    }
    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer);
      }
    };
  }, [playCount, settled]);

  const finishClearing = useCallback(() => setProgress("result"), []);

  function skipToGoal() {
    setJumpCount((current) => current + 1);
    setStepCount(goalSteps.length);
    setProgress("result");
  }

  function replay() {
    setJumpCount((current) => current + 1);
    setStepCount(0);
    setProgress("playing");
    setPlayCount((current) => current + 1);
  }

  return (
    <HowToPlayGoalFrame
      board={
        <div role="img" aria-label="ゴールの盤面" inert>
          <KotobaAteClearAnimation
            active={progress === "clearing"}
            startDelayMs={REVEAL_SETTLED_MS}
            onComplete={finishClearing}
          >
            <KotobaAteBoard
              // 飛ばした時と見せ直す時は、間の動きを流さずに、着いた先の姿を済んだ姿として描き直す。
              key={jumpCount}
              markedWords={listKotobaAteMarkedWords(problem, puzzleState)}
              latestWordRevealed
              draft={puzzleState.draft}
              pendingRomaji=""
              interactionDisabled={progress !== "playing"}
              operation={null}
              notice={null}
              clearedAnswerSpelling={
                progress === "playing" ? null : answerSpelling
              }
              figure={goalBoardFigure}
            />
          </KotobaAteClearAnimation>
        </div>
      }
      skippable={!settled}
      skipLabel="当てた姿まで飛ばす"
      onSkip={skipToGoal}
      replayable={settled}
      onReplay={replay}
    />
  );
}

export const _private = { goalSteps };
