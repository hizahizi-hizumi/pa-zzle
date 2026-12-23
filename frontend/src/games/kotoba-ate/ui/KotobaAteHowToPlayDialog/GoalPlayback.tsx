import { type CSSProperties, useCallback, useEffect, useState } from "react";
import {
  HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX,
  HowToPlayGoalFrame,
} from "@/components/HowToPlayGoalFrame";
import type { KotobaAteDraftInputState } from "@/games/kotoba-ate/play/draft-input";
import { createKotobaAteDraft } from "@/games/kotoba-ate/puzzle/draft";
import { listKotobaAteMarkedWords } from "@/games/kotoba-ate/puzzle/rules";
import { KotobaAteClearAnimation } from "@/games/kotoba-ate/ui/board/clear/KotobaAteClearAnimation";
import { KotobaAteBoard } from "@/games/kotoba-ate/ui/board/KotobaAteBoard";
import { planKotobaAteReply } from "@/games/kotoba-ate/ui/board/reply-timing";
import { useWordReveal } from "@/games/kotoba-ate/ui/board/use-word-reveal";
import {
  createExampleState,
  performExampleStep,
} from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/example-board";
import { goalFigure } from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog/example-definitions";
import type { KotobaAteKey } from "@/games/kotoba-ate/ui/keyboard/KotobaAteKeyboard";
import { kotobaAteSceneColorClassName } from "@/games/kotoba-ate/ui/scene-colors";
import type { GameProgress } from "@/games/play";
import { prefersReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

const GOAL_START_HOLD_MS = 1_000;
const GOAL_KANA_INTERVAL_MS = 170;
const GOAL_SUBMIT_PAUSE_MS = 300;
/** 返事を見終えてから、次の言葉に移るまでの間。 */
const GOAL_READ_REPLY_MS = 700;

type GoalStep = { key: KotobaAteKey; intervalMs: number };

const { problem, guesses, answerSpelling } = goalFigure;
const goalWords = new Set<string>(guesses);

/** 初めから数えて `guessCount` 語目までを決定した盤面で、最後の言葉への返事に掛かる時間。 */
function getReplyMs(guessCount: number): number {
  return planKotobaAteReply(
    listKotobaAteMarkedWords(problem, {
      guesses: guesses.slice(0, guessCount),
    }),
  ).settledMs;
}

const goalSteps: readonly GoalStep[] = guesses.flatMap((word, wordIndex) => [
  ...Array.from(word, (kana, kanaIndex) => ({
    key: { type: "kana", kana } as const,
    intervalMs:
      kanaIndex > 0
        ? GOAL_KANA_INTERVAL_MS
        : wordIndex === 0
          ? GOAL_START_HOLD_MS
          : getReplyMs(wordIndex) + GOAL_READ_REPLY_MS,
  })),
  { key: { type: "submit" } as const, intervalMs: GOAL_SUBMIT_PAUSE_MS },
]);

const initialGoalState = createExampleState(problem, {
  guesses: [],
  draft: createKotobaAteDraft(),
});

function getGoalState(stepCount: number): KotobaAteDraftInputState {
  return goalSteps
    .slice(0, stepCount)
    .reduce(
      (state, { key }, index) =>
        performExampleStep(state, key, goalWords, index),
      initialGoalState,
    );
}

/** 地の余白（`p-2`）の上下の合計。 */
const GOAL_GROUND_PADDING = "1rem";

const goalBoardStyle = {
  width: `min(24rem, min(100cqw, var(--how-to-play-goal-board-max, 100cqw)) - ${GOAL_GROUND_PADDING})`,
  height: `min(22rem, 100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - ${GOAL_GROUND_PADDING} - var(--how-to-play-goal-below, 0px))`,
} as const satisfies CSSProperties;

function ignorePress() {}

export function GoalPlayback() {
  const [playCount, setPlayCount] = useState(0);
  const [jumpCount, setJumpCount] = useState(0);
  const [stepCount, setStepCount] = useState(0);
  const [progress, setProgress] = useState<GameProgress>("playing");
  const settled = progress === "result";
  const { session, latestSubmissionId } = getGoalState(stepCount);
  const { puzzleState } = session;
  const markedWords = listKotobaAteMarkedWords(problem, puzzleState);
  const { reveal } = useWordReveal({
    markedWords,
    // 飛ばした先では、返事の途中を見せない。
    submissionId: settled ? null : latestSubmissionId,
    onSettled() {
      if (session.status === "cleared") {
        setProgress("clearing");
      }
    },
  });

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
          window.setTimeout(() => setStepCount(index + 1), elapsedMs),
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
        <div
          role="img"
          aria-label="ゴールの盤面"
          inert
          className={cn(
            kotobaAteSceneColorClassName,
            "rounded-md bg-(--kotoba-ground) p-2",
          )}
        >
          <div className="[container-type:size]" style={goalBoardStyle}>
            <KotobaAteClearAnimation
              active={progress === "clearing"}
              onComplete={finishClearing}
            >
              <KotobaAteBoard
                // 飛ばした時と見せ直す時は、間の動きを流さずに、着いた先の姿を済んだ姿として描き直す。
                key={jumpCount}
                markedWords={markedWords}
                reveal={reveal}
                draft={puzzleState.draft}
                pendingRomaji=""
                interactionDisabled={progress !== "playing"}
                operation={null}
                notice={null}
                clearedAnswerSpelling={
                  progress === "playing" ? null : answerSpelling
                }
                onPressSlot={ignorePress}
                onPressUnlocatedKana={ignorePress}
              />
            </KotobaAteClearAnimation>
          </div>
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
