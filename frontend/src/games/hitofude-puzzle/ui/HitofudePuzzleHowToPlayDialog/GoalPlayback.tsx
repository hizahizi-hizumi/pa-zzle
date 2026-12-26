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
import { HitofudePuzzleFigure } from "@/games/hitofude-puzzle/ui/board/HitofudePuzzleFigure";
import { playClearTrace } from "@/games/hitofude-puzzle/ui/board/play-clear-trace";
import { goalFigure } from "@/games/hitofude-puzzle/ui/HitofudePuzzleHowToPlayDialog/figure-boards";
import {
  getHitofudePuzzleFigureSide,
  hitofudePuzzleGoalCellMaxClassName,
} from "@/games/hitofude-puzzle/ui/HitofudePuzzleHowToPlayDialog/figure-size";
import { hitofudePuzzleGroundDesign } from "@/games/hitofude-puzzle/ui/hitofude-puzzle-ground-design";
import { prefersReducedMotion } from "@/lib/motion";

const GOAL_START_HOLD_MS = 700;

const GOAL_EXTEND_INTERVAL_MS = 45;

const { board, solution } = goalFigure;

const GOAL_GROUND_PADDING_PX = 12;

const goalSizeStyle = {
  "--hitofude-figure-cell": `min(calc((min(100cqw, var(--how-to-play-goal-board-max, 100cqw), 100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px)) - ${GOAL_GROUND_PADDING_PX * 2}px) / ${board.size}), var(--hitofude-goal-cell-max, 100cqw))`,
} as CSSProperties;

const sceneAttributes = getPlaySceneAttributes(hitofudePuzzleGroundDesign);

export function GoalPlayback() {
  const [playCount, setPlayCount] = useState(0);
  const [length, setLength] = useState(1);
  const [celebrating, setCelebrating] = useState(false);
  const [settled, setSettled] = useState(false);
  const figureRef = useRef<SVGSVGElement>(null);
  const filled = length === solution.length;

  // biome-ignore lint/correctness/useExhaustiveDependencies: 見せ直した回数は、刻み直す合図としてだけ使う
  useEffect(() => {
    if (settled) {
      return;
    }
    const timers: number[] = [];
    if (prefersReducedMotion()) {
      timers.push(
        window.setTimeout(() => {
          setLength(solution.length);
          setSettled(true);
        }, GOAL_START_HOLD_MS),
      );
    } else {
      for (let next = 2; next <= solution.length; next += 1) {
        timers.push(
          window.setTimeout(
            () => setLength(next),
            GOAL_START_HOLD_MS + (next - 1) * GOAL_EXTEND_INTERVAL_MS,
          ),
        );
      }
      timers.push(
        window.setTimeout(
          () => setCelebrating(true),
          GOAL_START_HOLD_MS + solution.length * GOAL_EXTEND_INTERVAL_MS,
        ),
      );
    }
    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer);
      }
    };
  }, [playCount, settled]);

  const finishCelebration = useCallback(() => {
    setCelebrating(false);
    setSettled(true);
  }, []);

  useEffect(() => {
    if (!celebrating) {
      return;
    }
    return playClearTrace(
      figureRef.current,
      solution.length,
      finishCelebration,
    );
  }, [celebrating, finishCelebration]);

  function skipToGoal() {
    setLength(solution.length);
    setCelebrating(false);
    setSettled(true);
  }

  function replay() {
    setLength(1);
    setCelebrating(false);
    setSettled(false);
    setPlayCount((count) => count + 1);
  }

  const side = getHitofudePuzzleFigureSide(board.size);
  return (
    <div className={hitofudePuzzleGoalCellMaxClassName} style={goalSizeStyle}>
      <HowToPlayGoalFrame
        board={
          <div
            role="img"
            aria-label="ゴールの盤面"
            {...sceneAttributes}
            className="rounded-lg bg-play-ground"
            style={{
              ...sceneAttributes.style,
              padding: GOAL_GROUND_PADDING_PX,
            }}
          >
            <div className="relative" style={{ width: side, height: side }}>
              <HitofudePuzzleFigure
                ref={figureRef}
                board={board}
                path={solution.slice(0, length)}
                isDeadEnd={false}
                solved={filled && (celebrating || settled)}
              />
            </div>
          </div>
        }
        skippable={!settled}
        skipLabel="通し終えた姿まで飛ばす"
        onSkip={skipToGoal}
        replayable={settled}
        onReplay={replay}
      />
    </div>
  );
}

export const _private = { GOAL_START_HOLD_MS, GOAL_EXTEND_INTERVAL_MS };
