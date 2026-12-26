import { type CSSProperties, useCallback, useEffect, useState } from "react";

import {
  HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX,
  HowToPlayGoalFrame,
} from "@/components/HowToPlayGoalFrame";
import { getPlaySceneAttributes } from "@/components/play-scene";
import type { GameProgress } from "@/games/play";
import type { ReflectionBoard as ReflectionBoardState } from "@/games/reflection/puzzle/board";
import { computeReflectionClues } from "@/games/reflection/puzzle/laser";
import { listReflectionClueMatches } from "@/games/reflection/puzzle/rules";
import { getReflectionFigureExtent } from "@/games/reflection/ui/board/board-geometry";
import { ReflectionBoard } from "@/games/reflection/ui/board/ReflectionBoard";
import { goalFigure } from "@/games/reflection/ui/ReflectionHowToPlayDialog/figure-boards";
import {
  getReflectionFigureSide,
  reflectionGoalUnitMaxClassName,
} from "@/games/reflection/ui/ReflectionHowToPlayDialog/figure-size";
import { reflectionGroundDesign } from "@/games/reflection/ui/reflection-ground-design";
import { prefersReducedMotion } from "@/lib/motion";

const GOAL_START_HOLD_MS = 900;

const GOAL_PLACE_INTERVAL_MS = 550;

const { solution, order } = goalFigure;
const clues = computeReflectionClues(solution);
const pieceCount = order.length;

function placeGoalPieces(count: number): ReflectionBoardState {
  const placed = new Set<number>(order.slice(0, count));
  return {
    size: solution.size,
    cells: solution.cells.map((cell, cellIndex) =>
      placed.has(cellIndex) ? cell : null,
    ),
  };
}

const goalSizeStyle = {
  "--reflection-figure-unit": `min(calc(min(100cqw, var(--how-to-play-goal-board-max, 100cqw), 100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px)) / ${getReflectionFigureExtent(solution.size)}), var(--reflection-goal-unit-max))`,
} as CSSProperties;

const playScene = getPlaySceneAttributes(reflectionGroundDesign);

function ignoreBoardPress() {}

export function GoalPlayback() {
  const [playCount, setPlayCount] = useState(0);
  const [count, setCount] = useState(0);
  const [progress, setProgress] = useState<GameProgress>("playing");
  const settled = progress === "result";

  // biome-ignore lint/correctness/useExhaustiveDependencies: 見せ直した回数は、刻み直す合図としてだけ使う
  useEffect(() => {
    if (settled) {
      return;
    }
    const timers: number[] = [];
    if (prefersReducedMotion()) {
      timers.push(
        window.setTimeout(() => {
          setCount(pieceCount);
          setProgress("result");
        }, GOAL_START_HOLD_MS),
      );
    } else {
      for (let next = 1; next <= pieceCount; next += 1) {
        timers.push(
          window.setTimeout(
            () => {
              setCount(next);
              if (next === pieceCount) {
                setProgress("clearing");
              }
            },
            GOAL_START_HOLD_MS + (next - 1) * GOAL_PLACE_INTERVAL_MS,
          ),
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
    setCount(pieceCount);
    setProgress("result");
  }

  function replay() {
    setCount(0);
    setProgress("playing");
    setPlayCount((current) => current + 1);
  }

  const board = placeGoalPieces(count);
  const side = getReflectionFigureSide(solution.size);
  return (
    <div className={reflectionGoalUnitMaxClassName} style={goalSizeStyle}>
      <HowToPlayGoalFrame
        board={
          <div
            {...playScene}
            role="img"
            aria-label="ゴールの盤面"
            // 白いページの上でも盤面の端が見えるよう、背景の色を敷く。
            className="relative bg-play-ground"
            style={{ ...playScene.style, width: side, height: side }}
          >
            <ReflectionBoard
              board={board}
              clues={clues}
              clueMatches={listReflectionClueMatches(board, clues)}
              selection={null}
              laser={null}
              interactionDisabled
              progress={progress}
              allPiecesPlaced={count === pieceCount}
              onSelectCell={ignoreBoardPress}
              onSelectClue={ignoreBoardPress}
              onRemovePiece={ignoreBoardPress}
              onClearAnimationComplete={finishClearing}
            />
          </div>
        }
        skippable={!settled}
        skipLabel="置き終えた姿まで飛ばす"
        onSkip={skipToGoal}
        replayable={settled}
        onReplay={replay}
      />
    </div>
  );
}

export const _private = {
  GOAL_START_HOLD_MS,
  GOAL_PLACE_INTERVAL_MS,
  placeGoalPieces,
};
