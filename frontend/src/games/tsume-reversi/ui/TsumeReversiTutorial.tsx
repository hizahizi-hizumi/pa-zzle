import { type ReactNode, useCallback, useRef, useState } from "react";

import { TutorialCrossFadeIntroScene } from "@/components/TutorialCrossFadeIntroScene";
import { TutorialCue } from "@/components/TutorialCue";
import {
  type TutorialFinish,
  TutorialOverlay,
  type TutorialPlayStart,
  type TutorialStageBoardIntro,
} from "@/components/TutorialOverlay";
import {
  findTsumeReversiTutorialHint,
  TSUME_REVERSI_TUTORIAL_PROGRESS_STEP_COUNT,
  type TsumeReversiTutorialBoardState,
  type TsumeReversiTutorialRuleId,
  tsumeReversiTutorial,
} from "@/games/tsume-reversi/tutorial/tutorial";
import { TsumeReversiClearAnimation } from "@/games/tsume-reversi/ui/board/clear/TsumeReversiClearAnimation";
import { TsumeReversiBoard } from "@/games/tsume-reversi/ui/board/TsumeReversiBoard";
import { TsumeReversiHowToPlayDialog } from "@/games/tsume-reversi/ui/TsumeReversiHowToPlayDialog";
import { tsumeReversiGameIdentity } from "@/games/tsume-reversi/ui/tsume-reversi-game-identity";
import {
  completeTutorial,
  finishTutorialIntro,
  getTutorialMessage,
  getTutorialSituation,
  performTutorialAction,
  startTutorial,
  type TutorialProgress,
} from "@/games/tutorial";

type TsumeReversiTutorialProgress = TutorialProgress<
  TsumeReversiTutorialRuleId,
  TsumeReversiTutorialBoardState
>;

type TsumeReversiTutorialProps = {
  open: boolean;
  playStart?: TutorialPlayStart;
  initialProgress?: TsumeReversiTutorialProgress;
  onClose: () => void;
};

const goalBoardState = tsumeReversiTutorial.goal();

function createCueOverlay(
  cellIndex: number | null,
  recallId: number | null,
): ReadonlyMap<number, ReactNode> | undefined {
  return cellIndex === null
    ? undefined
    : new Map([
        [
          cellIndex,
          <span
            key="cue"
            aria-hidden="true"
            className="pointer-events-none absolute inset-1"
          >
            <TutorialCue
              kind="pointer"
              placement="center"
              recallId={recallId}
              ground="light"
            />
          </span>,
        ],
      ]);
}

export function TsumeReversiTutorial({
  open,
  playStart,
  initialProgress,
  onClose,
}: TsumeReversiTutorialProps) {
  const [progress, setProgress] = useState<TsumeReversiTutorialProgress>(
    () => initialProgress ?? startTutorial(tsumeReversiTutorial),
  );
  const [hintRequestedProgress, setHintRequestedProgress] =
    useState<TsumeReversiTutorialProgress | null>(null);
  const [recall, setRecall] = useState<{
    progress: TsumeReversiTutorialProgress;
    id: number;
  } | null>(null);
  const recallIdRef = useRef(0);

  const { boardState } = progress;
  const { step } = getTutorialSituation(tsumeReversiTutorial, progress);
  const playing = progress.phase === "playing";
  const hintRequestable = playing && step === null;
  const hintShown = hintRequestable && hintRequestedProgress === progress;
  const cuedCellIndex = hintShown
    ? findTsumeReversiTutorialHint(boardState)
    : playing
      ? (step?.cellIndex ?? null)
      : null;

  const handleClearAnimationComplete = useCallback(() => {
    setProgress(completeTutorial);
  }, []);

  function handlePressCell(cellIndex: number): void {
    function perform(
      current: TsumeReversiTutorialProgress,
    ): TsumeReversiTutorialProgress {
      return performTutorialAction(tsumeReversiTutorial, current, {
        cellIndex,
      });
    }

    if (perform(progress) === progress) {
      recallIdRef.current += 1;
      setRecall({ progress, id: recallIdRef.current });
    }
    // 前の指を離す前に触れたマスは、前のマスを押す前の描画の関数で知らされるので、最新の進み具合から進める。
    setProgress(perform);
  }

  function reset(): void {
    setHintRequestedProgress(null);
    setRecall(null);
    setProgress(startTutorial(tsumeReversiTutorial));
  }

  function handleRestart(): void {
    reset();
    setProgress(finishTutorialIntro);
  }

  function handleClose(): void {
    reset();
    onClose();
  }

  const finish: TutorialFinish = playStart
    ? {
        entry: "home",
        difficulty: playStart.difficulty,
        onStartPlay() {
          reset();
          playStart.onStart();
        },
      }
    : { entry: "play", onReturnToPlay: handleClose };

  function renderBoard({
    scene,
    playing: introPlaying,
    onSceneEnd,
  }: TutorialStageBoardIntro) {
    return (
      <div className="aspect-square w-[min(100cqw,100cqh,28rem)] p-2">
        <TsumeReversiClearAnimation
          active={progress.phase === "solved"}
          lastPlacedCellIndex={boardState.lastPlacedCellIndex}
          onComplete={handleClearAnimationComplete}
        >
          <TutorialCrossFadeIntroScene
            scene={scene}
            playing={introPlaying}
            onSceneEnd={onSceneEnd}
          >
            {(showsGoal) => {
              const shown = showsGoal ? goalBoardState : boardState;
              return (
                <TsumeReversiBoard
                  board={shown.board}
                  lastPlacedCellIndex={shown.lastPlacedCellIndex}
                  interactionDisabled={showsGoal || !playing}
                  cellOverlays={
                    showsGoal
                      ? undefined
                      : createCueOverlay(
                          cuedCellIndex,
                          recall?.progress === progress ? recall.id : null,
                        )
                  }
                  onPressCell={handlePressCell}
                />
              );
            }}
          </TutorialCrossFadeIntroScene>
        </TsumeReversiClearAnimation>
      </div>
    );
  }

  return (
    <TutorialOverlay
      open={open}
      game={tsumeReversiGameIdentity}
      intro={tsumeReversiTutorial.intro}
      recap={tsumeReversiTutorial.rules.map((rule) => rule.label)}
      message={getTutorialMessage(tsumeReversiTutorial, progress, {
        entry: finish.entry,
        violationSettled: true,
      })}
      phase={progress.phase}
      progress={
        progress.phase === "solved" || progress.phase === "completed"
          ? 1
          : progress.stepIndex / TSUME_REVERSI_TUTORIAL_PROGRESS_STEP_COUNT
      }
      progressStepCount={TSUME_REVERSI_TUTORIAL_PROGRESS_STEP_COUNT}
      finish={finish}
      renderBoard={renderBoard}
      onIntroEnd={() => setProgress(finishTutorialIntro)}
      onRestart={handleRestart}
      renderHowToPlayDialog={(control) => (
        <TsumeReversiHowToPlayDialog {...control} />
      )}
      onRequestHint={
        hintRequestable && !hintShown
          ? () => setHintRequestedProgress(progress)
          : null
      }
      onClose={handleClose}
    />
  );
}
