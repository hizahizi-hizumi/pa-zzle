import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import { TutorialCrossFadeIntroScene } from "@/components/TutorialCrossFadeIntroScene";
import {
  type TutorialFinish,
  TutorialOverlay,
  type TutorialPlayStart,
  type TutorialStageBoardIntro,
} from "@/components/TutorialOverlay";
import { findArrowKeyDirection } from "@/games/arrow-key-direction";
import {
  createIceFloorMazeLastSlide,
  type IceFloorMazeBlockedInput,
  type IceFloorMazeLastSlide,
} from "@/games/ice-floor-maze/play/use-ice-floor-maze-play";
import {
  getIceFloorMazeNeighbor,
  type IceFloorMazeDirection,
  slideIceFloorMazePiece,
} from "@/games/ice-floor-maze/puzzle/rules";
import {
  findIceFloorMazeTutorialHint,
  getIceFloorMazeTutorialStepFocus,
  ICE_FLOOR_MAZE_TUTORIAL_PROGRESS_STEP_COUNT,
  type IceFloorMazeTutorialBoardState,
  type IceFloorMazeTutorialFocus,
  type IceFloorMazeTutorialMove,
  type IceFloorMazeTutorialRuleId,
  iceFloorMazeTutorial,
  iceFloorMazeTutorialPuzzle,
  iceFloorMazeTutorialRecap,
  listIceFloorMazeTutorialMoveCellIndices,
} from "@/games/ice-floor-maze/tutorial/tutorial";
import type { IceFloorMazeCellCue } from "@/games/ice-floor-maze/ui/board/cell-cue";
import { IceFloorMazeBoard } from "@/games/ice-floor-maze/ui/board/IceFloorMazeBoard";
import {
  getIceFloorMazeClearScopeProps,
  iceFloorMazeClearScopeClassName,
} from "@/games/ice-floor-maze/ui/board/play-ice-floor-maze-clear";
import { getIceFloorMazeSlideDurationMs } from "@/games/ice-floor-maze/ui/board/slide-timing";
import { IceFloorMazeHowToPlayDialog } from "@/games/ice-floor-maze/ui/IceFloorMazeHowToPlayDialog";
import { IceFloorMazeSwipeArea } from "@/games/ice-floor-maze/ui/IceFloorMazeSwipeArea";
import { iceFloorMazeGameIdentity } from "@/games/ice-floor-maze/ui/ice-floor-maze-game-identity";
import { useIceFloorMazeSoundEffects } from "@/games/ice-floor-maze/ui/use-ice-floor-maze-sound-effects";
import type { GameProgress } from "@/games/play";
import {
  completeTutorial,
  finishTutorialIntro,
  getTutorialMessage,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
  type TutorialMessage,
  type TutorialPhase,
  type TutorialProgress,
} from "@/games/tutorial";
import { prefersReducedMotion } from "@/lib/motion";
import { cn } from "@/lib/utils";

type IceFloorMazeTutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  initialProgress?: IceFloorMazeTutorialProgress;
  onClose: () => void;
};

type IceFloorMazeTutorialProgress = TutorialProgress<
  IceFloorMazeTutorialRuleId,
  IceFloorMazeTutorialBoardState
>;

const GUIDED_SLIDE_SETTLE_MS = 900;

const { board, goal } = iceFloorMazeTutorialPuzzle;
const goalBoardState = iceFloorMazeTutorial.goal();

const soundProgressByPhase = {
  intro: "playing",
  playing: "playing",
  solved: "clearing",
  completed: "result",
} as const satisfies Record<TutorialPhase, GameProgress>;

function ignoreSlideAnimationActivity(): void {}

function getSlideAnimationMs({ slide }: IceFloorMazeTutorialMove): number {
  return prefersReducedMotion()
    ? 0
    : getIceFloorMazeSlideDurationMs(slide.path.length);
}

function getGuidedSettleDelayMs(
  progress: IceFloorMazeTutorialProgress,
): number | null {
  const { lastMove } = progress.boardState;
  return progress.phase === "playing" && lastMove?.guided
    ? getSlideAnimationMs(lastMove) + GUIDED_SLIDE_SETTLE_MS
    : null;
}

export function IceFloorMazeTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: IceFloorMazeTutorialProps) {
  const [progress, setProgress] = useState<IceFloorMazeTutorialProgress>(
    () => initialProgress ?? startTutorial(iceFloorMazeTutorial),
  );
  const [guidedMove, setGuidedMove] = useState<{
    progress: IceFloorMazeTutorialProgress;
    previous: IceFloorMazeTutorialProgress;
  } | null>(null);
  const [settledProgress, setSettledProgress] =
    useState<IceFloorMazeTutorialProgress | null>(null);
  const [hintRequestedProgress, setHintRequestedProgress] =
    useState<IceFloorMazeTutorialProgress | null>(null);
  const [recall, setRecall] = useState<{
    progress: IceFloorMazeTutorialProgress;
    id: number;
  } | null>(null);
  const [lastSlide, setLastSlide] = useState<IceFloorMazeLastSlide | null>(
    null,
  );
  const [blockedInput, setBlockedInput] =
    useState<IceFloorMazeBlockedInput | null>(null);
  // 効果音は同じ `id` の入力で一度しか鳴らないので、最初からやり直しても前の回と重ならない `id` を振る。
  const inputIdRef = useRef(0);
  const guidedMovedAtRef = useRef(0);
  const situation = getTutorialSituation(iceFloorMazeTutorial, progress);
  const guiding = situation.step !== null;
  const playing = progress.phase === "playing";
  const { boardState } = progress;
  const recallId = recall?.progress === progress ? recall.id : null;
  const settleDelayMs = getGuidedSettleDelayMs(progress);
  const settling = settleDelayMs !== null && settledProgress !== progress;
  const shownProgress =
    settling && guidedMove?.progress === progress
      ? guidedMove.previous
      : progress;
  const shownSituation = getTutorialSituation(
    iceFloorMazeTutorial,
    shownProgress,
  );
  const hint =
    playing && !guiding && !settling && hintRequestedProgress === progress
      ? findIceFloorMazeTutorialHint(boardState)
      : null;
  const focus: IceFloorMazeTutorialFocus | null = settling
    ? null
    : guiding
      ? getIceFloorMazeTutorialStepFocus(situation, boardState)
      : hint;
  const swipe =
    focus !== null && situation.step === iceFloorMazeTutorial.steps[0]
      ? {
          cellIndex: focus.nextSlide.from,
          direction: focus.nextSlide.direction,
        }
      : null;
  const cue: IceFloorMazeCellCue | null =
    focus === null ? null : { cellIndex: focus.target, recallId, swipe };
  const teachesOperation =
    shownSituation.step === iceFloorMazeTutorial.steps[0];
  const spotlitCells =
    !playing || teachesOperation
      ? []
      : settling && boardState.lastMove
        ? listIceFloorMazeTutorialMoveCellIndices(boardState.lastMove)
        : (focus?.cellIndices ?? []);

  useIceFloorMazeSoundEffects(
    lastSlide,
    blockedInput,
    goal,
    soundProgressByPhase[progress.phase],
  );

  useEffect(() => {
    if (!open || settleDelayMs === null) {
      return;
    }
    const timer = window.setTimeout(
      () => setSettledProgress(progress),
      settleDelayMs,
    );
    return () => window.clearTimeout(timer);
  }, [open, progress, settleDelayMs]);

  const handleArrowKey = useEffectEvent((event: KeyboardEvent) => {
    const direction = findArrowKeyDirection(event.key);
    if (
      !direction ||
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    ) {
      return;
    }
    event.preventDefault();
    if (!event.repeat) {
      slide(direction);
    }
  });

  // チュートリアルは画面全体を覆うため、盤面のフォーカスに限定しない。
  useEffect(() => {
    if (!open || !playing) {
      return;
    }
    function handleKeyDown(event: KeyboardEvent): void {
      handleArrowKey(event);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, playing]);

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);

  function handleIntroEnd(): void {
    setProgress(finishTutorialIntro);
  }

  function nextInputId(): number {
    inputIdRef.current += 1;
    return inputIdRef.current;
  }

  function slide(direction: IceFloorMazeDirection): void {
    if (!playing) {
      return;
    }
    if (settling && boardState.lastMove) {
      if (
        Date.now() - guidedMovedAtRef.current <
        getSlideAnimationMs(boardState.lastMove)
      ) {
        return;
      }
      setSettledProgress(progress);
    }
    const next = performTutorialAction(iceFloorMazeTutorial, progress, {
      direction,
    });
    if (next === progress) {
      if (guiding) {
        setRecall((current) => ({
          progress,
          id: current?.progress === progress ? current.id + 1 : 0,
        }));
      }
      const from = boardState.puzzleState.position;
      if (
        slideIceFloorMazePiece(board, boardState.puzzleState, direction)
          .status === "blocked"
      ) {
        setBlockedInput({
          id: nextInputId(),
          direction,
          from,
          stopper: getIceFloorMazeNeighbor(board, from, direction),
        });
      }
      return;
    }
    const move = next.boardState.lastMove;
    if (move?.guided) {
      guidedMovedAtRef.current = Date.now();
      setGuidedMove({ progress: next, previous: progress });
    }
    setProgress(next);
    setBlockedInput(null);
    setLastSlide(
      move
        ? createIceFloorMazeLastSlide({
            id: nextInputId(),
            board,
            goal,
            slide: move.slide,
            isClearingMove: next.phase === "solved",
            entersTrap: false,
          })
        : null,
    );
  }

  function restart(): void {
    setGuidedMove(null);
    setSettledProgress(null);
    setHintRequestedProgress(null);
    setRecall(null);
    setLastSlide(null);
    setBlockedInput(null);
    setProgress(startTutorial(iceFloorMazeTutorial));
  }

  function handleRestart(): void {
    restart();
    setProgress(finishTutorialIntro);
  }

  function handleClose(): void {
    restart();
    onClose();
  }

  function handleStartPlay(): void {
    restart();
    playStart?.onStart();
  }

  const finish: TutorialFinish = playStart
    ? {
        entry: "home",
        difficulty: playStart.difficulty,
        onStartPlay: handleStartPlay,
      }
    : { entry: "play", onReturnToPlay: handleClose };

  const message: TutorialMessage =
    hint !== null
      ? hint.message
      : getTutorialMessage(iceFloorMazeTutorial, shownProgress, {
          entry: finish.entry,
          // どの滑りもルールに合うので、違反の一言は出ない。
          violationSettled: true,
        });

  function renderBoard({
    scene,
    playing: scenePlaying,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    const solving = playing && scene === null;
    return (
      <div className="flex h-[100cqh] w-[100cqw] flex-col">
        <IceFloorMazeSwipeArea disabled={!solving} onSwipe={slide}>
          <TutorialCrossFadeIntroScene
            scene={scene}
            playing={scenePlaying}
            onSceneEnd={onSceneEnd}
          >
            {(showsGoal) => {
              const { puzzleState } = showsGoal ? goalBoardState : boardState;
              return (
                <div
                  {...getIceFloorMazeClearScopeProps(
                    showsGoal ||
                      progress.phase === "solved" ||
                      progress.phase === "completed",
                  )}
                  className={cn("size-full", iceFloorMazeClearScopeClassName)}
                >
                  <IceFloorMazeBoard
                    board={board}
                    cells={puzzleState.cells}
                    blocks={puzzleState.blocks}
                    goal={goal}
                    position={puzzleState.position}
                    lastSlide={showsGoal ? null : lastSlide}
                    blockedInput={showsGoal ? null : blockedInput}
                    clearing={!showsGoal && progress.phase === "solved"}
                    cue={solving ? cue : null}
                    spotlitCells={solving ? spotlitCells : []}
                    // 手を引く間の入力抑止は時刻で管理するため、盤面の滑り完了通知を使わない。
                    onSlideAnimationActivityChange={
                      ignoreSlideAnimationActivity
                    }
                    onClearAnimationComplete={handleClearAnimationComplete}
                  />
                </div>
              );
            }}
          </TutorialCrossFadeIntroScene>
        </IceFloorMazeSwipeArea>
      </div>
    );
  }

  return (
    <TutorialOverlay
      open={open}
      game={iceFloorMazeGameIdentity}
      intro={iceFloorMazeTutorial.intro}
      recap={iceFloorMazeTutorialRecap}
      message={message}
      phase={progress.phase}
      spotlighting={playing && spotlitCells.length > 0}
      progress={
        progress.phase === "solved" || progress.phase === "completed"
          ? 1
          : shownProgress.stepIndex /
            ICE_FLOOR_MAZE_TUTORIAL_PROGRESS_STEP_COUNT
      }
      progressStepCount={ICE_FLOOR_MAZE_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onSkipClear={handleClearAnimationComplete}
      onIntroEnd={handleIntroEnd}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <IceFloorMazeHowToPlayDialog {...control} />
      )}
      onRequestHint={
        playing && !guiding && !settling && hint === null
          ? () => setHintRequestedProgress(progress)
          : null
      }
      onClose={handleClose}
    />
  );
}
