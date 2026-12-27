import { useCallback, useEffect, useState } from "react";

import { HowToPlayGoalFrame } from "@/components/HowToPlayGoalFrame";
import type { SolitaireOperation } from "@/games/solitaire/play/use-solitaire-play";
import { applySolitaireMove } from "@/games/solitaire/puzzle/rules";
import type { SolitaireState } from "@/games/solitaire/puzzle/state";
import { SOLITAIRE_TIGHT_CARD_OFFSET_RATIO } from "@/games/solitaire/ui/board/board-geometry";
import { FigureCardSizeScope } from "@/games/solitaire/ui/SolitaireHowToPlayDialog/FigureCardSizeScope";
import { FigureCardWidth } from "@/games/solitaire/ui/SolitaireHowToPlayDialog/FigureCardWidth";
import { goalFigure } from "@/games/solitaire/ui/SolitaireHowToPlayDialog/figure-boards";
import { HowToPlayBoard } from "@/games/solitaire/ui/SolitaireHowToPlayDialog/HowToPlayBoard";
import { prefersReducedMotion } from "@/lib/motion";

const GOAL_START_HOLD_MS = 900;

// 多数の手を数秒で見せるため、終盤は前の札の移動が終わる前に次の札を動かす。
const GOAL_MOVE_INTERVAL_START_MS = 360;
const GOAL_MOVE_INTERVAL_DECAY = 0.85;
const GOAL_MOVE_INTERVAL_MIN_MS = 50;

const goalStates: readonly SolitaireState[] = listGoalStates();

function listGoalStates(): SolitaireState[] {
  const states: SolitaireState[] = [goalFigure.start];
  for (const move of goalFigure.moves) {
    const previous = states.at(-1) ?? goalFigure.start;
    states.push(applySolitaireMove(previous, move) ?? previous);
  }
  return states;
}

const moveCount = goalFigure.moves.length;

function getMoveDelayMs(step: number): number {
  let delay = GOAL_START_HOLD_MS;
  for (let previous = 1; previous < step; previous += 1) {
    delay += Math.max(
      GOAL_MOVE_INTERVAL_MIN_MS,
      GOAL_MOVE_INTERVAL_START_MS * GOAL_MOVE_INTERVAL_DECAY ** (previous - 1),
    );
  }
  return delay;
}

function getMoveOperation(
  step: number,
  playCount: number,
): SolitaireOperation | null {
  const move = goalFigure.moves[step - 1];
  const stateBefore = goalStates[step - 1];
  if (!move || !stateBefore) {
    return null;
  }
  return {
    // 見せ直しても本番の盤面が同じ知らせとみなさないよう、見せた回数ごとに番号を分ける。
    id: playCount * (moveCount + 1) + step,
    type: "moved",
    move,
    stateBefore,
    isClearingMove: step === moveCount,
  };
}

export function GoalPlayback() {
  const [playCount, setPlayCount] = useState(0);
  // 見せている手と、その手の知らせ。知らせは手を進めたときに1回だけ作り、描き直しても同じ知らせを渡して、済んだ手の動きを流し直さない。
  const [shown, setShown] = useState<{
    step: number;
    operation: SolitaireOperation | null;
  }>({ step: 0, operation: null });
  const [skipped, setSkipped] = useState(false);
  const [settled, setSettled] = useState(false);
  const skipToGoal = useCallback(() => {
    setShown({ step: moveCount, operation: null });
    setSkipped(true);
    setSettled(true);
  }, []);

  useEffect(() => {
    if (settled || skipped) {
      return;
    }
    const timers: number[] = [];
    if (prefersReducedMotion()) {
      timers.push(window.setTimeout(skipToGoal, GOAL_START_HOLD_MS));
    } else {
      for (let next = 1; next <= moveCount; next += 1) {
        timers.push(
          window.setTimeout(
            () =>
              setShown({
                step: next,
                operation: getMoveOperation(next, playCount),
              }),
            getMoveDelayMs(next),
          ),
        );
      }
    }
    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer);
      }
    };
  }, [playCount, settled, skipped, skipToGoal]);

  const finishClearing = useCallback(() => setSettled(true), []);

  function replay() {
    setShown({ step: 0, operation: null });
    setSkipped(false);
    setSettled(false);
    setPlayCount((count) => count + 1);
  }

  return (
    <FigureCardSizeScope size="goal">
      <FigureCardWidth>
        {(cardWidth, areaWidth) => (
          <HowToPlayGoalFrame
            board={
              <div role="img" aria-label="ゴールの盤面">
                <HowToPlayBoard
                  state={goalStates[shown.step] ?? goalFigure.start}
                  layout={goalFigure.layout}
                  cardWidth={cardWidth}
                  columnCardCapacity={goalFigure.columnCardCapacity}
                  cardOffsetRatio={SOLITAIRE_TIGHT_CARD_OFFSET_RATIO}
                  selectedSource={null}
                  operation={shown.operation}
                  groundWidth={areaWidth}
                  onClearAnimationComplete={finishClearing}
                />
              </div>
            }
            skippable={!settled}
            skipLabel="運び終えた姿まで飛ばす"
            onSkip={skipToGoal}
            replayable={settled}
            onReplay={replay}
          />
        )}
      </FigureCardWidth>
    </FigureCardSizeScope>
  );
}

export const _private = {
  GOAL_START_HOLD_MS,
  getMoveDelayMs,
  getMoveOperation,
  goalStates,
};
