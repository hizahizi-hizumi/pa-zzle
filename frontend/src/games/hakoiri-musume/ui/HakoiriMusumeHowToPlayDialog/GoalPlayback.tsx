import { useCallback, useEffect, useState } from "react";

import {
  HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX,
  HowToPlayGoalFrame,
} from "@/components/HowToPlayGoalFrame";
import type { HakoiriMusumePiece } from "@/games/hakoiri-musume/puzzle/board";
import type { HakoiriMusumeDirection } from "@/games/hakoiri-musume/puzzle/rules";
import type { HakoiriMusumeState } from "@/games/hakoiri-musume/puzzle/state";
import { HakoiriMusumeGround } from "@/games/hakoiri-musume/ui/HakoiriMusumeGround";
import { moveHakoiriMusumeExamplePiece } from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog/example-board";
import { goalFigure } from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog/figure-boards";
import {
  getHakoiriMusumeGoalCellStyle,
  goalGroundStyle,
} from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog/figure-size";
import { HowToPlayBoard } from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog/HowToPlayBoard";
import { prefersReducedMotion } from "@/lib/motion";

/** 娘がどこにいて、何が出口への道をふさいでいるかを見渡せるようにする。 */
const GOAL_START_HOLD_MS = 1400;

/** 曲がり角から次の曲がり角まで、駒がまっすぐ動く長さ。 */
const GOAL_STROKE_MS = 260;

/** 1手ごとに、どの駒がどいてどこが空いたかを追えるようにする間。 */
const GOAL_HAND_PAUSE_MS = 380;

type GoalStroke = { state: HakoiriMusumeState; startsAtMs: number };

/** 同じ向きの続きをまとめ、曲がり角ごとに分ける。 */
function splitStrokes(
  directions: readonly HakoiriMusumeDirection[],
): HakoiriMusumeDirection[][] {
  const strokes: HakoiriMusumeDirection[][] = [];
  for (const direction of directions) {
    const last = strokes.at(-1);
    if (last?.[0] === direction) {
      last.push(direction);
    } else {
      strokes.push([direction]);
    }
  }
  return strokes;
}

function listGoalStrokes(): GoalStroke[] {
  const strokes: GoalStroke[] = [];
  let state: HakoiriMusumeState = { pieces: goalFigure.pieces };
  let startsAtMs = GOAL_START_HOLD_MS;
  for (const { pieceIndex, directions } of goalFigure.hands) {
    for (const stroke of splitStrokes(directions)) {
      state =
        moveHakoiriMusumeExamplePiece(
          goalFigure.layout,
          state,
          pieceIndex,
          stroke,
        )?.state ?? state;
      strokes.push({ state, startsAtMs });
      startsAtMs += GOAL_STROKE_MS;
    }
    startsAtMs += GOAL_HAND_PAUSE_MS;
  }
  return strokes;
}

const goalStrokes: readonly GoalStroke[] = listGoalStrokes();

const lastStroke = goalStrokes.at(-1)!;

/** 抜けていく動きは、娘が出口の前まで動き終えてから始める。 */
const goalClearsAtMs = lastStroke.startsAtMs + GOAL_STROKE_MS;

const clearingStep = goalStrokes.length + 1;

/** 娘が出口から抜けた後の箱。娘は最後の駒なので、除いてもほかの駒の番号は変わらない。 */
const emptiedPieces: readonly HakoiriMusumePiece[] =
  lastStroke.state.pieces.filter(({ target }) => target === null);

function getPiecesAt(step: number): readonly HakoiriMusumePiece[] {
  return step === 0
    ? goalFigure.pieces
    : (goalStrokes[step - 1] ?? lastStroke).state.pieces;
}

export function GoalPlayback() {
  const [playCount, setPlayCount] = useState(0);
  const [step, setStep] = useState(0);
  const [skipped, setSkipped] = useState(false);
  const [settled, setSettled] = useState(false);

  // biome-ignore lint/correctness/useExhaustiveDependencies: 見せ直した回数は、刻み直す合図としてだけ使う
  useEffect(() => {
    if (settled) {
      return;
    }
    const timers = prefersReducedMotion()
      ? [window.setTimeout(() => setStep(clearingStep), GOAL_START_HOLD_MS)]
      : [
          ...goalStrokes.map(({ startsAtMs }) => startsAtMs),
          goalClearsAtMs,
        ].map((startsAtMs, index) =>
          window.setTimeout(() => setStep(index + 1), startsAtMs),
        );
    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer);
      }
    };
  }, [playCount, settled]);

  const finishClearing = useCallback(() => setSettled(true), []);

  function skipToGoal() {
    setSkipped(true);
    setSettled(true);
  }

  function replay() {
    setStep(0);
    setSkipped(false);
    setSettled(false);
    setPlayCount((count) => count + 1);
  }

  return (
    <div
      style={getHakoiriMusumeGoalCellStyle(
        HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX,
      )}
    >
      <HowToPlayGoalFrame
        board={
          <div
            role="img"
            aria-label="ゴールの盤面"
            className="relative isolate overflow-hidden rounded-lg"
            style={goalGroundStyle}
          >
            <div className="absolute inset-0 -z-10">
              <HakoiriMusumeGround />
            </div>
            <HowToPlayBoard
              // 本番の盤面部品は、抜けていった娘の姿を駒に書き残すので、見せ直すときと飛ばすときは盤面を作り直す。
              key={`${playCount}-${skipped}`}
              layout={goalFigure.layout}
              pieces={skipped ? emptiedPieces : getPiecesAt(step)}
              // 演出を終えた後も止めずにおき、娘を箱の外に出したままにする。
              clearing={!skipped && step === clearingStep}
              onClearAnimationComplete={finishClearing}
              stepDurationMs={GOAL_STROKE_MS}
            />
          </div>
        }
        skippable={!settled}
        skipLabel="娘が箱から出た姿まで飛ばす"
        onSkip={skipToGoal}
        replayable={settled}
        onReplay={replay}
      />
    </div>
  );
}

export const _private = {
  GOAL_START_HOLD_MS,
  goalStrokes,
  goalClearsAtMs,
  emptiedPieces,
};
