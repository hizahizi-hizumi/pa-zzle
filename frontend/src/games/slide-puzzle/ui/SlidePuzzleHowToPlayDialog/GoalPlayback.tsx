import { useCallback, useEffect, useState } from "react";

import { HowToPlayGoalFrame } from "@/components/HowToPlayGoalFrame";
import type { SlidePuzzleOperation } from "@/games/slide-puzzle/play/use-slide-puzzle-play";
import {
  applySlidePuzzleSlide,
  getSlidePuzzleSlide,
} from "@/games/slide-puzzle/puzzle/rules";
import type { SlidePuzzleBoard } from "@/games/slide-puzzle/puzzle/state";
import { goalFigure } from "@/games/slide-puzzle/ui/SlidePuzzleHowToPlayDialog/figure-boards";
import { HowToPlayBoard } from "@/games/slide-puzzle/ui/SlidePuzzleHowToPlayDialog/HowToPlayBoard";
import { prefersReducedMotion } from "@/lib/motion";


const GOAL_START_HOLD_MS = 900;


const GOAL_SLIDE_INTERVAL_MS = 550;

type SlidOperation = Extract<SlidePuzzleOperation, { type: "slid" }>;


const goalOperations: readonly SlidOperation[] = listGoalOperations();

function listGoalOperations(): SlidOperation[] {
  const operations: SlidOperation[] = [];
  let board: SlidePuzzleBoard = goalFigure.start;
  for (const [index, tile] of goalFigure.tappedTiles.entries()) {
    const slide = getSlidePuzzleSlide(board, board.indexOf(tile));
    if (slide === null) {
      break;
    }
    const boardAfter = applySlidePuzzleSlide(board, slide);
    operations.push({
      id: index + 1,
      type: "slid",
      slide,
      boardBefore: board,
      boardAfter,
      isClearingMove: index === goalFigure.tappedTiles.length - 1,
    });
    board = boardAfter;
  }
  return operations;
}

const goalBoard = goalOperations.at(-1)?.boardAfter ?? goalFigure.start;


function getBoardAt(step: number): SlidePuzzleBoard {
  return goalOperations[step - 1]?.boardAfter ?? goalFigure.start;
}







export function GoalPlayback() {
  const [playCount, setPlayCount] = useState(0);
  const [step, setStep] = useState(0);
  const [skipped, setSkipped] = useState(false);
  const [settled, setSettled] = useState(false);
  const stepCount = goalOperations.length;

  // スライドさせる間合いはタイマーで刻む。見せ直すたびに刻み直すので、見せ直した回数で張り直す。
  // biome-ignore lint/correctness/useExhaustiveDependencies: 見せ直した回数は、刻み直す合図としてだけ使う
  useEffect(() => {
    if (settled || skipped) {
      return;
    }
    const timers: number[] = [];
    if (prefersReducedMotion()) {
      timers.push(
        window.setTimeout(() => {
          setStep(stepCount);
          setSkipped(true);
          setSettled(true);
        }, GOAL_START_HOLD_MS),
      );
    } else {
      for (let next = 1; next <= stepCount; next += 1) {
        timers.push(
          window.setTimeout(
            () => setStep(next),
            GOAL_START_HOLD_MS + (next - 1) * GOAL_SLIDE_INTERVAL_MS,
          ),
        );
      }
    }
    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer);
      }
    };
  }, [playCount, settled, skipped, stepCount]);

  const finishClearing = useCallback(() => setSettled(true), []);

  function skipToGoal() {
    setStep(stepCount);
    setSkipped(true);
    setSettled(true);
  }

  function replay() {
    setStep(0);
    setSkipped(false);
    setSettled(false);
    setPlayCount((count) => count + 1);
  }

  const operation = skipped ? null : (goalOperations[step - 1] ?? null);
  return (
    <HowToPlayGoalFrame
      board={
        <div role="img" aria-label="ゴールの盤面">
          <HowToPlayBoard
            board={skipped ? goalBoard : getBoardAt(step)}
            size="goal"
            // 見せ直しても本番の盤面が同じ知らせとみなさないよう、見せた回数ごとに番号を分ける。
            operation={
              operation === null
                ? null
                : { ...operation, id: playCount * stepCount + operation.id }
            }
            clearing={!skipped && !settled && step === stepCount}
            onClearAnimationComplete={finishClearing}
          />
        </div>
      }
      skippable={!settled}
      skipLabel="完成した姿まで飛ばす"
      onSkip={skipToGoal}
      replayable={settled}
      onReplay={replay}
    />
  );
}

export const _private = {
  GOAL_START_HOLD_MS,
  GOAL_SLIDE_INTERVAL_MS,
  goalOperations,
};
