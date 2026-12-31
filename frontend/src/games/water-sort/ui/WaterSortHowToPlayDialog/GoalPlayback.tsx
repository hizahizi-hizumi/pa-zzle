import {
  type CSSProperties,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX,
  HowToPlayGoalFrame,
} from "@/components/HowToPlayGoalFrame";
import { getPlaySceneAttributes } from "@/components/play-scene";
import type { WaterSortOperation } from "@/games/water-sort/play/use-water-sort-play";
import { applyWaterSortMove } from "@/games/water-sort/puzzle/rules";
import type { WaterSortState } from "@/games/water-sort/puzzle/state";
import { getPourTiming } from "@/games/water-sort/ui/board/pour/pour-timing";
import { STANDARD_TUBE_ASPECT_RATIO } from "@/games/water-sort/ui/board/test-tube/test-tube-geometry";
import { BottleSizeScope } from "@/games/water-sort/ui/WaterSortHowToPlayDialog/BottleSizeScope";
import { getBottleRowWidthRatio } from "@/games/water-sort/ui/WaterSortHowToPlayDialog/bottle-size";
import { goalFigure } from "@/games/water-sort/ui/WaterSortHowToPlayDialog/figure-boards";
import {
  HOW_TO_PLAY_POUR_ROOM_RATIO,
  HowToPlayBoard,
} from "@/games/water-sort/ui/WaterSortHowToPlayDialog/HowToPlayBoard";
import { onHowToPlayScroll } from "@/games/water-sort/ui/WaterSortHowToPlayDialog/how-to-play-scroll";
import { waterSortGroundDesign } from "@/games/water-sort/ui/water-sort-ground-design";
import { prefersReducedMotion } from "@/lib/motion";

const GOAL_START_HOLD_MS = 700;

/** 注ぎ元と注ぎ先を1手ずつ追えるよう、止まってから次に動くまで間を空ける。 */
const GOAL_POUR_GAP_MS = 600;

const goalStates: readonly WaterSortState[] = listGoalStates();

function listGoalStates(): WaterSortState[] {
  const states: WaterSortState[] = [goalFigure.start];
  for (const move of goalFigure.moves) {
    const previous = states.at(-1) ?? goalFigure.start;
    states.push(applyWaterSortMove(previous, move) ?? previous);
  }
  return states;
}

const goalPourStartTimes: readonly number[] = listGoalPourStartTimes();

function listGoalPourStartTimes(): number[] {
  const times: number[] = [];
  let next = GOAL_START_HOLD_MS;
  goalFigure.moves.forEach((move, index) => {
    times.push(next);
    const before = goalStates[index]?.[move.destinationBottleIndex] ?? [];
    const after = goalStates[index + 1]?.[move.destinationBottleIndex] ?? [];
    next +=
      getPourTiming(after.length - before.length).durationMs + GOAL_POUR_GAP_MS;
  });
  return times;
}

const pourCount = goalFigure.moves.length;

function getPourOperation(
  step: number,
  playCount: number,
): WaterSortOperation | null {
  const move = goalFigure.moves[step - 1];
  const stateBefore = goalStates[step - 1];
  const stateAfter = goalStates[step];
  if (!move || !stateBefore || !stateAfter) {
    return null;
  }
  return {
    // 見せ直しても本番の盤面が同じ知らせとみなさないよう、見せた回数ごとに番号を分ける。
    id: playCount * (pourCount + 1) + step,
    type: "poured",
    ...move,
    stateBefore,
    stateAfter,
    isClearingMove: step === pourCount,
  };
}

const playScene = getPlaySceneAttributes(waterSortGroundDesign);

/** 試験管の幅を 1 とした、左右と下の地の余白。 */
const GOAL_GROUND_MARGIN_RATIO = 0.3;
const goalGroundMargin = `calc(var(--water-sort-figure-bottle) * ${GOAL_GROUND_MARGIN_RATIO})`;
const goalGroundStyle: CSSProperties = {
  ...playScene.style,
  paddingInline: goalGroundMargin,
  paddingBottom: goalGroundMargin,
};

/** 地の余白と再生・下部ボタンの段まで置き場所に収める。 */
const goalSizeStyle = {
  "--water-sort-figure-bottle": `min(calc(100cqw / (${getBottleRowWidthRatio(goalFigure.start.length)} + ${GOAL_GROUND_MARGIN_RATIO * 2})), calc((100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px)) / ${HOW_TO_PLAY_POUR_ROOM_RATIO + 1 / STANDARD_TUBE_ASPECT_RATIO + GOAL_GROUND_MARGIN_RATIO}), var(--water-sort-example-bottle))`,
} as CSSProperties;

export function GoalPlayback() {
  const [playCount, setPlayCount] = useState(0);
  const [step, setStep] = useState(0);
  const [skipped, setSkipped] = useState(false);
  const [settled, setSettled] = useState(false);
  const boardRef = useRef<HTMLDivElement>(null);
  const skipToGoal = useCallback(() => {
    setStep(pourCount);
    setSkipped(true);
    setSettled(true);
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: 見せ直した回数は、刻み直す合図としてだけ使う
  useEffect(() => {
    if (settled || skipped) {
      return;
    }
    const timers: number[] = [];
    if (prefersReducedMotion()) {
      timers.push(
        window.setTimeout(() => {
          setStep(pourCount);
          setSkipped(true);
          setSettled(true);
        }, GOAL_START_HOLD_MS),
      );
    } else {
      goalPourStartTimes.forEach((startMs, index) => {
        timers.push(window.setTimeout(() => setStep(index + 1), startMs));
      });
    }
    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer);
      }
    };
  }, [playCount, settled, skipped]);

  // 注ぐ動きは画面の座標で描くので、盤面を送ると盤面から外れる。送ったら残りを飛ばし、そろえ終えた姿を見せる。
  useEffect(() => {
    const element = boardRef.current;
    if (settled || element === null) {
      return;
    }
    return onHowToPlayScroll(element, skipToGoal);
  }, [settled, skipToGoal]);

  const finishClearing = useCallback(() => setSettled(true), []);

  function replay() {
    setStep(0);
    setSkipped(false);
    setSettled(false);
    setPlayCount((count) => count + 1);
  }

  return (
    <BottleSizeScope size="goal">
      <div style={goalSizeStyle}>
        <HowToPlayGoalFrame
          board={
            // HowToPlayGoalFrame が盤面の箱に背景を敷き、右端に再生ボタンを揃えるので、余白も箱に含める。
            <div
              {...playScene}
              role="img"
              aria-label="ゴールの盤面"
              style={goalGroundStyle}
            >
              <HowToPlayBoard
                ref={boardRef}
                size="goal"
                bottles={goalStates[step] ?? goalFigure.start}
                sourceBottleIndex={null}
                operation={skipped ? null : getPourOperation(step, playCount)}
                cleared={settled}
                onClearAnimationComplete={finishClearing}
              />
            </div>
          }
          skippable={!settled}
          skipLabel="そろえ終えた姿まで飛ばす"
          onSkip={skipToGoal}
          replayable={settled}
          onReplay={replay}
        />
      </div>
    </BottleSizeScope>
  );
}

export const _private = {
  GOAL_POUR_GAP_MS,
  GOAL_START_HOLD_MS,
  goalPourStartTimes,
  getPourOperation,
};
