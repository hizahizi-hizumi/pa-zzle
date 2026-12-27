import { useCallback, useEffect, useEffectEvent, useState } from "react";
import type { KotobaAteDraftInputState } from "@/games/kotoba-ate/play/draft-input";
import { createKotobaAteDraft } from "@/games/kotoba-ate/puzzle/draft";
import type { KotobaAteKana } from "@/games/kotoba-ate/puzzle/kana";
import {
  listKotobaAteCarriedKana,
  listKotobaAteMarkedWords,
  listKotobaAteOpenedKana,
} from "@/games/kotoba-ate/puzzle/rules";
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
import type { GameProgress } from "@/games/play";
import { prefersReducedMotion } from "@/lib/motion";

type GoalSceneProps = {
  /** 途中を見せずに、当てた姿から始める。 */
  startsAtGoal: boolean;
  onReachGoal: () => void;
  /** 動きを減らす設定で、始まりの盤面を見せ終えた。 */
  onSkipToGoal: () => void;
};

const GOAL_START_HOLD_MS = 1_000;
const GOAL_KANA_INTERVAL_MS = 170;
const GOAL_SUBMIT_PAUSE_MS = 300;
/** 返事を見終えてから、次の言葉に移るまでの間。 */
const GOAL_READ_REPLY_MS = 700;

type GoalStep = { key: KotobaAteKey; intervalMs: number };

const { problem, guesses, answerSpelling } = goalFigure;
const openedKana = listKotobaAteOpenedKana(problem);

/** 初めから数えて `guessCount` 語目までを決定した盤面で、最後の言葉への返事に掛かる時間。 */
function getReplyMs(guessCount: number): number {
  return planKotobaAteReply(
    listKotobaAteMarkedWords(problem, {
      guesses: guesses.slice(0, guessCount),
    }),
    openedKana,
  ).settledMs;
}

/** 場所まで分かっている文字を除いた、入れる文字。 */
function listTypedKana(wordIndex: number): KotobaAteKana[] {
  const knownKana = listKotobaAteCarriedKana(problem, {
    guesses: guesses.slice(0, wordIndex),
  });
  return Array.from(guesses[wordIndex]!).filter(
    (_, index) => knownKana[index] === null,
  );
}

const goalSteps: readonly GoalStep[] = guesses.flatMap((_, wordIndex) => [
  ...listTypedKana(wordIndex).map((kana, order) => ({
    key: { type: "kana", kana } as const,
    intervalMs:
      order > 0
        ? GOAL_KANA_INTERVAL_MS
        : wordIndex === 0
          ? GOAL_START_HOLD_MS
          : getReplyMs(wordIndex) + GOAL_READ_REPLY_MS,
  })),
  { key: { type: "submit" } as const, intervalMs: GOAL_SUBMIT_PAUSE_MS },
]);

const initialGoalState = createExampleState(problem, {
  guesses: [],
  draft: createKotobaAteDraft(problem.answer.length),
});

function getGoalState(stepCount: number): KotobaAteDraftInputState {
  return goalSteps
    .slice(0, stepCount)
    .reduce(
      (state, { key }, index) => performExampleStep(state, key, index),
      initialGoalState,
    );
}

function ignorePress() {}

/** ゴールの盤面の1回分の再生。見せ直すときは、描き直して初めから始める。 */
export function GoalScene({
  startsAtGoal,
  onReachGoal,
  onSkipToGoal,
}: GoalSceneProps) {
  const [stepCount, setStepCount] = useState(
    startsAtGoal ? goalSteps.length : 0,
  );
  const [progress, setProgress] = useState<GameProgress>(
    startsAtGoal ? "result" : "playing",
  );
  const { session, latestSubmissionId } = getGoalState(stepCount);
  const { puzzleState } = session;
  const markedWords = listKotobaAteMarkedWords(problem, puzzleState);
  const { reveal } = useWordReveal({
    openedKana,
    markedWords,
    submissionId: startsAtGoal ? null : latestSubmissionId,
    onSettled() {
      if (session.status === "cleared") {
        setProgress("clearing");
      }
    },
  });
  const skipToGoal = useEffectEvent(onSkipToGoal);

  useEffect(() => {
    if (startsAtGoal) {
      return;
    }
    const timers: number[] = [];
    if (prefersReducedMotion()) {
      timers.push(window.setTimeout(() => skipToGoal(), GOAL_START_HOLD_MS));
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
  }, [startsAtGoal]);

  const finishClearing = useCallback(() => {
    setProgress("result");
    onReachGoal();
  }, [onReachGoal]);

  return (
    <KotobaAteClearAnimation
      active={progress === "clearing"}
      onComplete={finishClearing}
    >
      <KotobaAteBoard
        openedKana={openedKana}
        markedWords={markedWords}
        reveal={reveal}
        draft={puzzleState.draft}
        pendingRomaji=""
        interactionDisabled={progress !== "playing"}
        operation={null}
        notice={null}
        clearedAnswerSpelling={progress === "playing" ? null : answerSpelling}
        onPressSlot={ignorePress}
        onPressUnlocatedKana={ignorePress}
        figure={{ reservedRowCount: guesses.length, status: "guesses-left" }}
      />
    </KotobaAteClearAnimation>
  );
}

export const _private = { goalSteps };
