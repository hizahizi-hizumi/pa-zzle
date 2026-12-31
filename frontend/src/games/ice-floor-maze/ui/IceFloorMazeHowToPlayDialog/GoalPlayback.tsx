import {
  type CSSProperties,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX,
  HowToPlayGoalFrame,
} from "@/components/HowToPlayGoalFrame";
import {
  createIceFloorMazeLastSlide,
  type IceFloorMazeLastSlide,
} from "@/games/ice-floor-maze/play/use-ice-floor-maze-play";
import {
  applyIceFloorMazeSlide,
  type IceFloorMazeSlide,
  slideIceFloorMazePiece,
} from "@/games/ice-floor-maze/puzzle/rules";
import {
  createIceFloorMazeInitialState,
  type IceFloorMazeState,
} from "@/games/ice-floor-maze/puzzle/state";
import { getIceFloorMazeBoardViewBox } from "@/games/ice-floor-maze/ui/board/board-geometry";
import { IceFloorMazeBoard } from "@/games/ice-floor-maze/ui/board/IceFloorMazeBoard";
import {
  getIceFloorMazeClearScopeProps,
  iceFloorMazeClearScopeClassName,
} from "@/games/ice-floor-maze/ui/board/play-ice-floor-maze-clear";
import { getIceFloorMazeSlideDurationMs } from "@/games/ice-floor-maze/ui/board/slide-timing";
import { goalFigure } from "@/games/ice-floor-maze/ui/IceFloorMazeHowToPlayDialog/figure-boards";
import {
  getIceFloorMazeFigureSizeStyle,
  iceFloorMazeGoalCellMaxClassName,
} from "@/games/ice-floor-maze/ui/IceFloorMazeHowToPlayDialog/figure-size";
import { prefersReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

const GOAL_START_HOLD_MS = 1400;

const GOAL_SLIDE_GAP_MS = 600;

const { board, start, goal, solution } = goalFigure;

type IceFloorMazeSlid = Extract<IceFloorMazeSlide, { status: "slid" }>;

function createPlayback() {
  const states: IceFloorMazeState[] = [
    createIceFloorMazeInitialState(board, start),
  ];
  const slides: IceFloorMazeSlid[] = [];
  for (const direction of solution) {
    const current = states.at(-1)!;
    const slide = slideIceFloorMazePiece(board, current, direction);
    if (slide.status !== "slid") {
      throw new RangeError("Ice floor maze goal figure must slide");
    }
    states.push(applyIceFloorMazeSlide(current, slide));
    slides.push(slide);
  }
  return { states, slides };
}

const playback = createPlayback();

function listSlideStartsMs() {
  const starts: number[] = [];
  let startMs = GOAL_START_HOLD_MS;
  for (const slide of playback.slides) {
    starts.push(startMs);
    startMs +=
      getIceFloorMazeSlideDurationMs(slide.path.length) + GOAL_SLIDE_GAP_MS;
  }
  return starts;
}

const slideStartsMs = listSlideStartsMs();

const finalStep = playback.slides.length;

const GOAL_SURFACE_PADDING_PX = 8;

const goalStyle = {
  "--ice-floor-maze-figure-cell": `min(calc((min(100cqw, var(--how-to-play-goal-board-max, 100cqw), 100cqh - ${HOW_TO_PLAY_GOAL_REPLAY_ROW_HEIGHT_PX}px - var(--how-to-play-goal-below, 0px)) - ${GOAL_SURFACE_PADDING_PX * 2}px) / ${getIceFloorMazeBoardViewBox(board).width}), var(--ice-floor-maze-goal-cell-max, 100cqw))`,
} as CSSProperties;

function createLastSlide(step: number, id: number): IceFloorMazeLastSlide {
  return createIceFloorMazeLastSlide({
    id,
    board,
    goal,
    slide: playback.slides[step - 1]!,
    isClearingMove: step === finalStep,
    entersTrap: false,
  });
}

function ignoreSlideAnimationActivity(): void {}

export function GoalPlayback() {
  const [playCount, setPlayCount] = useState(0);
  const [step, setStep] = useState(0);
  const [settled, setSettled] = useState(false);

  const [jumped, setJumped] = useState(false);

  // 滑らせていく間合いはタイマーで刻む。見せ直すたびに刻み直すので、見せ直した回数で張り直す。
  // biome-ignore lint/correctness/useExhaustiveDependencies: 見せ直した回数は、刻み直す合図としてだけ使う
  useEffect(() => {
    if (settled) {
      return;
    }
    if (prefersReducedMotion()) {
      const timer = window.setTimeout(() => {
        setStep(finalStep);
        setJumped(true);
        setSettled(true);
      }, GOAL_START_HOLD_MS);
      return () => window.clearTimeout(timer);
    }
    const timers = slideStartsMs.map((startMs, index) =>
      window.setTimeout(() => setStep(index + 1), startMs),
    );
    return () => {
      for (const timer of timers) {
        window.clearTimeout(timer);
      }
    };
  }, [playCount, settled]);

  // 盤面は直前の滑りが替わったときだけ動かすので、同じ手の間は同じ値を渡す。手の番号は見せ直すたびに替える。
  const lastSlide = useMemo(
    () =>
      step === 0 || jumped
        ? null
        : createLastSlide(step, playCount * (finalStep + 1) + step),
    [step, jumped, playCount],
  );

  const finishCelebration = useCallback(() => {
    setSettled(true);
  }, []);

  function skipToGoal() {
    setStep(finalStep);
    setJumped(true);
    setSettled(true);
  }

  function replay() {
    setStep(0);
    setJumped(false);
    setSettled(false);
    setPlayCount((count) => count + 1);
  }

  const { cells, blocks, position } = playback.states[step]!;
  return (
    <div className={iceFloorMazeGoalCellMaxClassName} style={goalStyle}>
      <HowToPlayGoalFrame
        board={
          <div
            role="img"
            aria-label="ゴールの盤面"
            style={{ padding: GOAL_SURFACE_PADDING_PX }}
          >
            <div
              {...getIceFloorMazeClearScopeProps(step === finalStep)}
              className={cn("flex flex-col", iceFloorMazeClearScopeClassName)}
              style={getIceFloorMazeFigureSizeStyle(board)}
            >
              <IceFloorMazeBoard
                board={board}
                cells={cells}
                blocks={blocks}
                goal={goal}
                position={position}
                lastSlide={lastSlide}
                blockedInput={null}
                clearing={step === finalStep && !settled}
                onSlideAnimationActivityChange={ignoreSlideAnimationActivity}
                onClearAnimationComplete={finishCelebration}
              />
            </div>
          </div>
        }
        skippable={!settled}
        skipLabel="ゴールで止まった姿まで飛ばす"
        onSkip={skipToGoal}
        replayable={settled}
        onReplay={replay}
      />
    </div>
  );
}

export const _private = { GOAL_START_HOLD_MS, slideStartsMs, playback };
